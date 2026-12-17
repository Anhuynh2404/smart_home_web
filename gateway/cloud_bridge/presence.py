"""Presence, LWT, heartbeat timeout, and ADR-018 boot/retained-state session tracking."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Any, Callable

from .config import BridgeConfig
from .rtdb_adapter import RtdbClientProtocol
from .storage import BridgeStorage, PRIORITY_SYSTEM
from .validation import validate_heartbeat_payload, validate_node_state_payload, validate_node_status_payload


@dataclass
class NodeRuntimeState:
    node_id: str
    online: bool = False
    session_epoch: int = 0
    last_seen_ms: int = 0
    has_fresh_state_in_session: bool = False
    fw_version: str | None = None
    rssi_dbm: int | None = None


class PresenceManager:
    """
    Tracks gateway presence, broker health, and ESP32 node presence (SYS-FR-008, ADR-018).

    - Handles LWT (`online: false`) and birth (`online: true`).
    - Marks node OFFLINE if silent for > node_offline_timeout_s (default 30s = 3 × 10s heartbeat).
    - On node boot/reconnect, marks devices UNKNOWN until a fresh state snapshot or ack arrives
      in the new session (prevents stale pre-disconnect retained state from masquerading as fresh).
    """

    def __init__(
        self,
        config: BridgeConfig,
        rtdb: RtdbClientProtocol,
        storage: BridgeStorage,
        *,
        node_to_devices: dict[str, list[str]] | None = None,
        clock_ms: Callable[[], int] | None = None,
        event_id_factory: Callable[[], str] | None = None,
    ) -> None:
        self._config = config
        self._rtdb = rtdb
        self._storage = storage
        self._clock_ms = clock_ms or (lambda: int(time.time() * 1000))
        self._event_id_factory = event_id_factory or self._default_event_id
        self._lock = threading.Lock()
        self._nodes: dict[str, NodeRuntimeState] = {}
        self._node_to_devices: dict[str, list[str]] = dict(node_to_devices or {})
        self._mqtt_broker_up = False

    def _default_event_id(self) -> str:
        return f"01JPR{self._clock_ms():015d}000000"[:26]

    def register_node_devices(self, node_id: str, device_ids: list[str]) -> None:
        with self._lock:
            self._node_to_devices[node_id] = list(device_ids)
            self._nodes.setdefault(node_id, NodeRuntimeState(node_id=node_id))

    def is_node_online(self, node_id: str) -> bool:
        with self._lock:
            state = self._nodes.get(node_id)
            return bool(state and state.online and self._mqtt_broker_up)

    def is_broker_up(self) -> bool:
        with self._lock:
            return self._mqtt_broker_up

    def get_node_state(self, node_id: str) -> NodeRuntimeState | None:
        with self._lock:
            return self._nodes.get(node_id)

    def set_broker_connected(self, connected: bool) -> None:
        now = self._clock_ms()
        with self._lock:
            prev = self._mqtt_broker_up
            self._mqtt_broker_up = connected
        self.publish_gateway_heartbeat(status="ONLINE")
        if prev and not connected:
            self._emit_system_event(
                level="ERROR",
                category="CONNECTION",
                code="MQTT_BROKER_DOWN",
                message_key="event.mqtt_broker_down",
                params={"gatewayId": self._config.gateway_id},
                ts=now,
            )

    def publish_gateway_heartbeat(self, status: str = "ONLINE") -> None:
        now = self._clock_ms()
        payload = {
            "gatewayId": self._config.gateway_id,
            "status": status,
            "lastSeen": now,
            "updatedAt": now,
            "version": self._config.version,
            "mqttBrokerUp": self.is_broker_up(),
            "eventQueueDepth": self._storage.queue_depth(),
            "schemaVersion": 1,
        }
        self._rtdb.write_or_buffer(
            dedupe_key=f"gw_hb_{now // 1000}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/system/gateway",
            payload=payload,
            priority=PRIORITY_SYSTEM,
        )

    def handle_node_status(
        self, node_id: str, payload: dict[str, Any], *, retain: bool = False
    ) -> None:
        validated = validate_node_status_payload(payload)
        now = self._clock_ms()
        online = bool(validated["online"])

        with self._lock:
            node = self._nodes.setdefault(node_id, NodeRuntimeState(node_id=node_id))
            was_online = node.online
            node.online = online
            node.last_seen_ms = now
            if validated["fwVersion"]:
                node.fw_version = str(validated["fwVersion"])
            if validated["rssiDbm"] is not None:
                node.rssi_dbm = int(validated["rssiDbm"])
            if online and not was_online:
                # New node session (boot/reconnect): require fresh state before trusting old values
                node.session_epoch += 1
                node.has_fresh_state_in_session = False
            devices = list(self._node_to_devices.get(node_id, []))

        node_doc: dict[str, Any] = {
            "nodeId": node_id,
            "type": "ESP32C3",
            "status": "ONLINE" if online else "OFFLINE",
            "lastSeen": now,
            "updatedAt": now,
            "schemaVersion": 1,
        }
        if node.fw_version:
            node_doc["fwVersion"] = node.fw_version
        if node.rssi_dbm is not None:
            node_doc["rssiDbm"] = node.rssi_dbm

        self._rtdb.write_or_buffer(
            dedupe_key=f"node_status_{node_id}_{node.session_epoch}_{online}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/system/nodes/{node_id}",
            payload=node_doc,
            priority=PRIORITY_SYSTEM,
        )

        for device_id in devices:
            dev_patch: dict[str, Any] = {
                "connection": "ONLINE" if online else "OFFLINE",
                "lastSeen": now,
                "updatedAt": now,
            }
            if online and not was_online:
                # ADR-018: Website displays UNKNOWN until fresh reportedState arrives in new session
                dev_patch["reportedState"] = {
                    "power": "UNKNOWN",
                    "feedbackMode": "OPEN_LOOP",
                    "reportedAt": now,
                }
            self._rtdb.write_or_buffer(
                dedupe_key=f"dev_conn_{device_id}_{node.session_epoch}_{online}",
                method="PATCH",
                relative_path=f"homes/{self._config.home_id}/devices/{device_id}",
                payload=dev_patch,
                priority=PRIORITY_SYSTEM,
            )

        if not online:
            self._emit_system_event(
                level="WARNING",
                category="CONNECTION",
                code="NODE_OFFLINE",
                message_key="event.node_offline",
                params={"nodeId": node_id, "retained": retain},
                ts=now,
            )

    def handle_node_heartbeat(self, node_id: str, payload: dict[str, Any]) -> None:
        validated = validate_heartbeat_payload(payload)
        now = self._clock_ms()

        with self._lock:
            node = self._nodes.setdefault(node_id, NodeRuntimeState(node_id=node_id))
            node.online = True
            node.last_seen_ms = now
            if validated["rssiDbm"] is not None:
                node.rssi_dbm = int(validated["rssiDbm"])
            devices = list(self._node_to_devices.get(node_id, []))

        node_patch: dict[str, Any] = {
            "status": "ONLINE",
            "lastSeen": now,
            "updatedAt": now,
        }
        if validated["rssiDbm"] is not None:
            node_patch["rssiDbm"] = int(validated["rssiDbm"])
        self._rtdb.write_or_buffer(
            dedupe_key=f"node_hb_{node_id}_{validated['seq']}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/system/nodes/{node_id}",
            payload=node_patch,
            priority=PRIORITY_SYSTEM,
        )
        for device_id in devices:
            self._rtdb.write_or_buffer(
                dedupe_key=f"dev_hb_{device_id}_{validated['seq']}",
                method="PATCH",
                relative_path=f"homes/{self._config.home_id}/devices/{device_id}",
                payload={"lastSeen": now, "updatedAt": now},
                priority=PRIORITY_SYSTEM,
            )

    def handle_node_state(
        self, node_id: str, payload: dict[str, Any], *, retain: bool = False
    ) -> bool:
        """
        Reconcile reportedState from node/state snapshot (ADR-018).
        Rejects stale retained snapshot if the node is currently OFFLINE.
        """
        validated = validate_node_state_payload(payload)
        now = self._clock_ms()

        with self._lock:
            node = self._nodes.setdefault(node_id, NodeRuntimeState(node_id=node_id))
            if retain and not node.online:
                # Stale retained state from a disconnected/previous session must not appear fresh
                return False
            node.last_seen_ms = now
            node.has_fresh_state_in_session = True
            registered = set(self._node_to_devices.get(node_id, []))

        for device_id, state_obj in validated["devices"].items():
            if registered and device_id not in registered:
                continue
            reported: dict[str, Any] = {
                "power": state_obj["power"],
                "feedbackMode": "OPEN_LOOP",
                "reportedAt": now,
            }
            if validated.get("lastCommandId"):
                reported["ackCommandId"] = validated["lastCommandId"]
            self._rtdb.write_or_buffer(
                dedupe_key=f"state_{node_id}_{device_id}_{validated.get('seq', now)}",
                method="PATCH",
                relative_path=f"homes/{self._config.home_id}/devices/{device_id}",
                payload={
                    "reportedState": reported,
                    "lastSeen": now,
                    "updatedAt": now,
                },
                priority=PRIORITY_SYSTEM,
            )
        return True

    def check_heartbeat_timeouts(self) -> list[str]:
        """Mark silent nodes OFFLINE after node_offline_timeout_s (default 30 s)."""
        now = self._clock_ms()
        timeout_ms = int(self._config.node_offline_timeout_s * 1000)
        timed_out: list[str] = []

        with self._lock:
            candidates = [
                node.node_id
                for node in self._nodes.values()
                if node.online and node.last_seen_ms > 0 and (now - node.last_seen_ms) > timeout_ms
            ]

        for node_id in candidates:
            self.handle_node_status(node_id, {"schemaVersion": 1, "online": False}, retain=False)
            timed_out.append(node_id)
        return timed_out

    def _emit_system_event(
        self,
        *,
        level: str,
        category: str,
        code: str,
        message_key: str,
        params: dict[str, Any],
        ts: int,
    ) -> None:
        event_id = self._event_id_factory()
        self._rtdb.write_or_buffer(
            dedupe_key=f"sysev_{code}_{event_id}",
            method="PUT",
            relative_path=f"homes/{self._config.home_id}/systemEvents/{event_id}",
            payload={
                "eventId": event_id,
                "ts": ts,
                "level": level,
                "source": "GATEWAY",
                "category": category,
                "code": code,
                "messageKey": message_key,
                "params": params,
                "schemaVersion": 1,
            },
            priority=PRIORITY_SYSTEM,
        )
