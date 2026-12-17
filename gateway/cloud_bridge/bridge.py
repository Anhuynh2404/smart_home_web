"""Phase 4 Cloud Bridge orchestrator connecting Firebase Local Emulator RTDB <-> Local Mosquitto."""

from __future__ import annotations

import logging
import re
import threading
import time
from typing import Any

from .auth import GatewayAuthClient
from .command_lifecycle import CommandLifecycleManager
from .config import BridgeConfig
from .mqtt_adapter import MqttAdapter, MqttInboundMessage
from .presence import PresenceManager
from .rtdb_adapter import RtdbEmulatorAdapter, RtdbError
from .storage import BridgeStorage, PRIORITY_SYSTEM
from .telemetry import TelemetryProcessor

logger = logging.getLogger("smart_home.cloud_bridge")

NODE_TOPIC_RE = re.compile(
    r"^sh/v1/(?P<home_id>[a-z0-9-]{3,40})/node/(?P<node_id>[a-z0-9-]{3,40})/"
    r"(?P<kind>telemetry|motion|ack|state|status|heartbeat)$"
)


class CloudBridgeService:
    """
    Single-service Phase 4 Python Cloud Bridge (ADR-009, simulator-only).

    - Authenticates to Firebase Emulator with ADR-010 least-privilege custom token.
    - Bridges RTDB PENDING commands -> MQTT cmd -> device ack -> RTDB SUCCESS/FAILED.
    - Bridges MQTT telemetry/motion/status/heartbeat/state -> RTDB sensors/system/devices.
    - Never touches door/* or face/* topics in Phase 4.
    """

    def __init__(self, config: BridgeConfig) -> None:
        self._config = config
        self._storage = BridgeStorage(config.sqlite_path, max_event_queue=config.max_event_queue)
        self._auth = GatewayAuthClient(config)
        self._rtdb = RtdbEmulatorAdapter(config, self._auth, self._storage)
        self._presence = PresenceManager(config, self._rtdb, self._storage)
        self._telemetry = TelemetryProcessor(config, self._rtdb)
        self._mqtt = MqttAdapter(
            config,
            on_message=self._on_mqtt_message,
            on_transport_ack=self._on_transport_ack,
            on_broker_state=self._on_broker_state,
            on_invalid_payload=self._on_invalid_mqtt_payload,
        )
        self._commands = CommandLifecycleManager(
            config, self._rtdb, self._mqtt, self._presence, self._storage
        )
        self._stop_event = threading.Event()
        self._devices_cache: dict[str, dict[str, Any]] = {}
        self._last_gateway_hb_s = 0.0

    def start(self) -> None:
        self._auth.ensure_authenticated()
        self._sync_registry_from_rtdb()
        self._mqtt.start()
        self._presence.publish_gateway_heartbeat(status="ONLINE")
        self._last_gateway_hb_s = time.monotonic()

    def stop(self) -> None:
        self._stop_event.set()
        try:
            self._presence.publish_gateway_heartbeat(status="OFFLINE")
        except Exception:
            pass
        self._mqtt.stop()
        self._storage.close()

    def run_forever(self) -> None:
        self.start()
        try:
            while not self._stop_event.is_set():
                self.tick()
                self._stop_event.wait(self._config.command_poll_interval_s)
        finally:
            self.stop()

    def tick(self) -> None:
        """One polling & housekeeping iteration (commands, timeouts, heartbeat, queue flush)."""
        try:
            self._rtdb.flush_queue()
            self._poll_pending_commands()
        except RtdbError as err:
            logger.warning("RTDB poll warning (HTTP %s): %s", err.status_code, err)

        self._commands.sweep_in_flight()
        self._presence.check_heartbeat_timeouts()

        now_mono = time.monotonic()
        if now_mono - self._last_gateway_hb_s >= self._config.gateway_heartbeat_interval_s:
            self._presence.publish_gateway_heartbeat(status="ONLINE")
            self._last_gateway_hb_s = now_mono

    def _sync_registry_from_rtdb(self) -> None:
        devices = self._rtdb.get(f"homes/{self._config.home_id}/devices") or {}
        if isinstance(devices, dict):
            self._devices_cache = devices
            node_map: dict[str, list[str]] = {}
            for dev_id, doc in devices.items():
                if not isinstance(doc, dict):
                    continue
                node_id = doc.get("nodeId")
                if isinstance(node_id, str) and doc.get("type") in ("LAMP", "FAN"):
                    node_map.setdefault(node_id, []).append(dev_id)
            for node_id, dev_ids in node_map.items():
                self._presence.register_node_devices(node_id, dev_ids)

        sensors = self._rtdb.get(f"homes/{self._config.home_id}/sensors") or {}
        if isinstance(sensors, dict):
            for sensor_id, doc in sensors.items():
                if not isinstance(doc, dict):
                    continue
                node_id = doc.get("nodeId")
                kind = doc.get("kind")
                if isinstance(node_id, str) and isinstance(kind, str):
                    self._telemetry.register_sensor(node_id, kind, sensor_id)

    def _poll_pending_commands(self) -> None:
        cmds = self._rtdb.get(f"homes/{self._config.home_id}/commands") or {}
        if not isinstance(cmds, dict):
            return
        pending = [
            doc
            for doc in cmds.values()
            if isinstance(doc, dict) and doc.get("status") == "PENDING"
        ]
        pending.sort(key=lambda d: int(d.get("issuedAt", 0)))
        for cmd_doc in pending:
            device_id = str(cmd_doc.get("deviceId", ""))
            device_doc = self._devices_cache.get(device_id)
            if device_doc is None:
                fetched = self._rtdb.get(f"homes/{self._config.home_id}/devices/{device_id}")
                if isinstance(fetched, dict):
                    self._devices_cache[device_id] = fetched
                    device_doc = fetched
            self._commands.handle_pending_command(cmd_doc, device_doc)

    def _on_broker_state(self, connected: bool) -> None:
        self._presence.set_broker_connected(connected)

    def _on_transport_ack(self, command_id: str) -> None:
        self._commands.on_transport_ack(command_id)

    def _on_mqtt_message(self, msg: MqttInboundMessage) -> None:
        match = NODE_TOPIC_RE.match(msg.topic)
        if not match or match.group("home_id") != self._config.home_id:
            return
        node_id = match.group("node_id")
        kind = match.group("kind")
        try:
            if kind == "telemetry":
                self._telemetry.handle_telemetry(node_id, msg.payload)
            elif kind == "motion":
                self._telemetry.handle_motion(node_id, msg.payload)
            elif kind == "ack":
                self._commands.on_device_ack(node_id, msg.payload)
            elif kind == "state":
                self._presence.handle_node_state(node_id, msg.payload, retain=msg.retain)
            elif kind == "status":
                self._presence.handle_node_status(node_id, msg.payload, retain=msg.retain)
            elif kind == "heartbeat":
                self._presence.handle_node_heartbeat(node_id, msg.payload)
        except Exception as exc:
            self._on_invalid_mqtt_payload(
                msg.topic, getattr(exc, "code", "CONTRACT_VIOLATION"), str(exc)
            )

    def _on_invalid_mqtt_payload(self, topic: str, code: str, message: str) -> None:
        logger.warning("Rejected invalid MQTT payload on %s (%s): %s", topic, code, message)
        now = int(time.time() * 1000)
        event_id = f"01JIV{now:015d}000000"[:26]
        self._rtdb.write_or_buffer(
            dedupe_key=f"invalid_mqtt_{code}_{now}",
            method="PUT",
            relative_path=f"homes/{self._config.home_id}/systemEvents/{event_id}",
            payload={
                "eventId": event_id,
                "ts": now,
                "level": "SECURITY" if code == "BIOMETRIC_DATA_FORBIDDEN" else "WARNING",
                "source": "GATEWAY",
                "category": "SYSTEM",
                "code": code,
                "messageKey": "event.invalid_mqtt_payload",
                "params": {"topic": topic},
                "schemaVersion": 1,
            },
            priority=PRIORITY_SYSTEM,
        )
