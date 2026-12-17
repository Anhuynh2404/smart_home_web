"""Command lifecycle manager separating transport PUBACK (SENT) from device ACK (SUCCESS/FAILED)."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Any, Callable

from .config import BridgeConfig
from .mqtt_adapter import MqttTransportProtocol
from .presence import PresenceManager
from .rtdb_adapter import RtdbClientProtocol
from .storage import BridgeStorage, PRIORITY_COMMAND, PRIORITY_SYSTEM
from .validation import (
    ContractViolationError,
    assert_controllable_command_target,
    validate_ack_payload,
)


@dataclass
class InFlightCommand:
    command_id: str
    device_id: str
    node_id: str
    desired_power: str
    desired_version: int
    issued_at: int
    expires_at: int
    ack_deadline: int
    seq: int
    status: str = "PENDING"  # PENDING | SENT | SUCCESS | FAILED | TIMEOUT | EXPIRED
    sent_at: int | None = None
    retried_once: bool = False


class CommandLifecycleManager:
    """
    Implements API_CONTRACT.md §5 & MQTT_PROTOCOL.md §5, §8:

    - Validates target device (LAMP/FAN only, zero remote door unlock), expiry, and offline fail-fast.
    - Deduplicates by commandId via SQLite processed_commands store (24h).
    - Publishes MQTT cmd with QoS 1, retain=False, absolute expiresAt + remaining ttlMs + seq.
    - Transport PUBACK transitions PENDING -> SENT ONLY (never SUCCESS).
    - Application node/{id}/ack transitions SENT -> SUCCESS (if result=OK and state matches) or FAILED.
    - Terminal states are immutable:
      - Late ACK after TIMEOUT keeps command TIMEOUT while reconciling reportedState if newer.
      - Out-of-order ACK (desiredVersion < current ackVersion) never overwrites reportedState.
    """

    def __init__(
        self,
        config: BridgeConfig,
        rtdb: RtdbClientProtocol,
        mqtt: MqttTransportProtocol,
        presence: PresenceManager,
        storage: BridgeStorage,
        *,
        clock_ms: Callable[[], int] | None = None,
        event_id_factory: Callable[[], str] | None = None,
    ) -> None:
        self._config = config
        self._rtdb = rtdb
        self._mqtt = mqtt
        self._presence = presence
        self._storage = storage
        self._clock_ms = clock_ms or (lambda: int(time.time() * 1000))
        self._event_id_factory = event_id_factory or self._default_event_id
        self._lock = threading.Lock()
        self._in_flight: dict[str, InFlightCommand] = {}
        self._node_seq: dict[str, int] = {}
        self._device_ack_version: dict[str, int] = {}
        self._event_counter = 0

    def _default_event_id(self) -> str:
        self._event_counter += 1
        return f"01JCM{self._clock_ms():015d}{self._event_counter:06d}"[:26]

    def _next_seq(self, node_id: str) -> int:
        seq = self._node_seq.get(node_id, 0) + 1
        self._node_seq[node_id] = seq
        return seq

    def set_known_ack_version(self, device_id: str, ack_version: int) -> None:
        with self._lock:
            self._device_ack_version[device_id] = max(
                self._device_ack_version.get(device_id, 0), ack_version
            )

    def handle_pending_command(
        self,
        command_doc: dict[str, Any],
        device_doc: dict[str, Any] | None,
    ) -> str:
        """
        Process a PENDING command from RTDB. Returns the resulting bridge action/status:
        'DISPATCHED', 'DUPLICATE_SKIPPED', 'EXPIRED', or 'FAILED'.
        """
        command_id = str(command_doc.get("commandId", ""))
        device_id = str(command_doc.get("deviceId", ""))
        action = command_doc.get("action")
        params = command_doc.get("params") or {}
        desired_power = params.get("power") if isinstance(params, dict) else None
        desired_version = int(command_doc.get("desiredVersion", 0))
        issued_at = int(command_doc.get("issuedAt", 0))
        expires_at = int(command_doc.get("expiresAt", 0))
        ack_deadline = int(command_doc.get("ackDeadline", expires_at))
        status = str(command_doc.get("status", ""))
        now = self._clock_ms()

        if status != "PENDING":
            return "DUPLICATE_SKIPPED"

        with self._lock:
            if command_id in self._in_flight or self._storage.has_processed_command(command_id):
                return "DUPLICATE_SKIPPED"

        # 1. Validate target & forbid remote door unlock (SEC-007)
        try:
            assert_controllable_command_target(device_id, device_doc, action, desired_power)
        except ContractViolationError as exc:
            self._mark_command_terminal(
                command_id=command_id,
                device_id=device_id,
                desired_version=desired_version,
                status="FAILED",
                error_code="UNSUPPORTED" if exc.code != "INVALID_PARAMS" else "INVALID_PARAMS",
                now=now,
            )
            return "FAILED"

        assert device_doc is not None
        node_id = str(device_doc.get("nodeId", ""))
        current_ack_ver = int(
            (device_doc.get("reportedState") or {}).get("ackVersion", 0)
            if isinstance(device_doc.get("reportedState"), dict)
            else 0
        )
        self.set_known_ack_version(device_id, current_ack_ver)

        # 2. Check expiry before dispatch (ADR-016 / ADR-017)
        if now >= expires_at:
            self._mark_command_terminal(
                command_id=command_id,
                device_id=device_id,
                desired_version=desired_version,
                status="EXPIRED",
                error_code="EXPIRED_AT_NODE",
                now=now,
            )
            self._emit_system_event(
                "WARNING",
                "COMMAND_EXPIRED",
                "event.command_expired",
                {"commandId": command_id, "deviceId": device_id},
                now,
            )
            return "EXPIRED"

        # 3. Fail-fast if broker down or node offline (ADR-017)
        if not self._mqtt.is_connected() or not self._presence.is_node_online(node_id):
            self._mark_command_terminal(
                command_id=command_id,
                device_id=device_id,
                desired_version=desired_version,
                status="FAILED",
                error_code="DEVICE_OFFLINE",
                now=now,
            )
            return "FAILED"

        # 4. Dispatch non-retained QoS 1 MQTT cmd (wait for PUBACK to transition PENDING -> SENT)
        with self._lock:
            seq = self._next_seq(node_id)
            in_flight = InFlightCommand(
                command_id=command_id,
                device_id=device_id,
                node_id=node_id,
                desired_power=str(desired_power),
                desired_version=desired_version,
                issued_at=issued_at,
                expires_at=expires_at,
                ack_deadline=ack_deadline,
                seq=seq,
                status="PENDING",
            )
            self._in_flight[command_id] = in_flight
            self._storage.record_processed_command(
                command_id, "PENDING", device_id, desired_version, now
            )

        remaining_ttl_ms = max(1, expires_at - now)
        mqtt_cmd = {
            "schemaVersion": 1,
            "commandId": command_id,
            "deviceId": device_id,
            "action": "SET_POWER",
            "params": {"power": str(desired_power)},
            "expiresAt": expires_at,
            "ttlMs": remaining_ttl_ms,
            "seq": seq,
        }
        try:
            self._mqtt.publish_command(node_id, mqtt_cmd)
        except Exception:
            self._mark_command_terminal(
                command_id=command_id,
                device_id=device_id,
                desired_version=desired_version,
                status="FAILED",
                error_code="DEVICE_OFFLINE",
                now=self._clock_ms(),
            )
            return "FAILED"
        return "DISPATCHED"

    def on_transport_ack(self, command_id: str) -> bool:
        """
        MQTT QoS 1 PUBACK handler (MQTT_PROTOCOL.md §5).
        Transitions PENDING -> SENT ONLY. NEVER marks SUCCESS or mutates reportedState.
        """
        now = self._clock_ms()
        with self._lock:
            cmd = self._in_flight.get(command_id)
            if cmd is None or cmd.status != "PENDING":
                return False
            cmd.status = "SENT"
            cmd.sent_at = now
            self._storage.record_processed_command(
                command_id, "SENT", cmd.device_id, cmd.desired_version, now
            )

        self._rtdb.write_or_buffer(
            dedupe_key=f"cmd_sent_{command_id}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/commands/{command_id}",
            payload={
                "status": "SENT",
                "sentAt": now,
                "updatedAt": now,
            },
            priority=PRIORITY_COMMAND,
        )
        return True

    def on_device_ack(self, node_id: str, raw_payload: dict[str, Any]) -> str:
        """
        Application-level node/{id}/ack handler (API_CONTRACT.md §5, TC-055).
        Only valid device ACK transitions SENT -> SUCCESS or FAILED.
        """
        ack = validate_ack_payload(raw_payload)
        command_id = str(ack["commandId"])
        device_id = str(ack["deviceId"])
        result = str(ack["result"])
        error_code = ack.get("errorCode")
        state = ack.get("state")
        reported_power = state.get("power") if isinstance(state, dict) else None
        now = self._clock_ms()

        with self._lock:
            cmd = self._in_flight.get(command_id)
            if cmd is None:
                return "UNKNOWN_COMMAND"
            if cmd.device_id != device_id or cmd.node_id != node_id:
                return "IDENTITY_MISMATCH"

            current_ack_ver = self._device_ack_version.get(device_id, 0)

            # Out-of-order guard (TC-055): older desiredVersion must not overwrite newer reportedState
            if cmd.desired_version < current_ack_ver:
                self._emit_system_event(
                    "WARNING",
                    "OUT_OF_ORDER_ACK",
                    "event.out_of_order_ack",
                    {
                        "commandId": command_id,
                        "deviceId": device_id,
                        "desiredVersion": cmd.desired_version,
                        "currentAckVersion": current_ack_ver,
                    },
                    now,
                )
                return "OUT_OF_ORDER_ACK"

            # Late ACK after TIMEOUT (TC-055): command stays TIMEOUT (immutable), reconcile reportedState
            if cmd.status == "TIMEOUT":
                if result in ("OK", "DUPLICATE") and reported_power in ("ON", "OFF"):
                    self._device_ack_version[device_id] = cmd.desired_version
                    self._reconcile_reported_state(
                        device_id=device_id,
                        power=reported_power,
                        command_id=command_id,
                        ack_version=cmd.desired_version,
                        now=now,
                    )
                    self._emit_system_event(
                        "WARNING",
                        "LATE_ACK",
                        "event.late_ack",
                        {"commandId": command_id, "deviceId": device_id},
                        now,
                    )
                    return "LATE_ACK_RECONCILED"
                return "LATE_ACK_IGNORED"

            # Other terminal states are immutable
            if cmd.status in ("SUCCESS", "FAILED", "EXPIRED"):
                return "ALREADY_TERMINAL"

            # If device ACK raced ahead of PUBACK callback, promote through SENT first
            if cmd.status == "PENDING":
                cmd.status = "SENT"
                cmd.sent_at = now
                self._rtdb.write_or_buffer(
                    dedupe_key=f"cmd_sent_{command_id}",
                    method="PATCH",
                    relative_path=f"homes/{self._config.home_id}/commands/{command_id}",
                    payload={"status": "SENT", "sentAt": now, "updatedAt": now},
                    priority=PRIORITY_COMMAND,
                )

            if result in ("OK", "DUPLICATE") and reported_power == cmd.desired_power:
                cmd.status = "SUCCESS"
                self._device_ack_version[device_id] = cmd.desired_version
                self._storage.record_processed_command(
                    command_id, "SUCCESS", device_id, cmd.desired_version, now
                )
                self._reconcile_reported_state(
                    device_id=device_id,
                    power=reported_power,
                    command_id=command_id,
                    ack_version=cmd.desired_version,
                    now=now,
                )
                self._rtdb.write_or_buffer(
                    dedupe_key=f"cmd_ok_{command_id}",
                    method="PATCH",
                    relative_path=f"homes/{self._config.home_id}/commands/{command_id}",
                    payload={
                        "status": "SUCCESS",
                        "ackedAt": now,
                        "resultState": {"power": reported_power},
                        "updatedAt": now,
                    },
                    priority=PRIORITY_COMMAND,
                )
                return "SUCCESS"

            # REJECTED / FAILED / mismatched reported state
            mapped_err = error_code or (
                "REJECTED_BY_DEVICE" if result == "REJECTED" else "HW_FAULT"
            )
            cmd.status = "FAILED"
            self._storage.record_processed_command(
                command_id, "FAILED", device_id, cmd.desired_version, now
            )
            self._rtdb.write_or_buffer(
                dedupe_key=f"cmd_fail_{command_id}",
                method="PATCH",
                relative_path=f"homes/{self._config.home_id}/commands/{command_id}",
                payload={
                    "status": "FAILED",
                    "errorCode": mapped_err,
                    "ackedAt": now,
                    "updatedAt": now,
                },
                priority=PRIORITY_COMMAND,
            )
            self._clear_pending_command(device_id)
            return "FAILED"

    def sweep_in_flight(self) -> list[tuple[str, str]]:
        """
        Periodic sweep for retry-at-50%-ackDeadline, TIMEOUT, and EXPIRED transitions.
        Returns list of (command_id, transition_taken).
        """
        now = self._clock_ms()
        transitions: list[tuple[str, str]] = []

        with self._lock:
            items = list(self._in_flight.values())

        for cmd in items:
            if cmd.status == "PENDING" and now >= cmd.expires_at:
                self._mark_command_terminal(
                    command_id=cmd.command_id,
                    device_id=cmd.device_id,
                    desired_version=cmd.desired_version,
                    status="EXPIRED",
                    error_code="EXPIRED_AT_NODE",
                    now=now,
                )
                transitions.append((cmd.command_id, "EXPIRED"))
            elif cmd.status == "SENT":
                if now >= cmd.ack_deadline:
                    self._mark_command_terminal(
                        command_id=cmd.command_id,
                        device_id=cmd.device_id,
                        desired_version=cmd.desired_version,
                        status="TIMEOUT",
                        error_code="DEVICE_OFFLINE",
                        now=now,
                    )
                    self._emit_system_event(
                        "WARNING",
                        "COMMAND_TIMEOUT",
                        "event.command_timeout",
                        {"commandId": cmd.command_id, "deviceId": cmd.device_id},
                        now,
                    )
                    transitions.append((cmd.command_id, "TIMEOUT"))
                elif (
                    not cmd.retried_once
                    and cmd.sent_at is not None
                    and now >= cmd.sent_at + max(500, (cmd.ack_deadline - cmd.sent_at) // 2)
                    and now < cmd.expires_at
                    and self._mqtt.is_connected()
                    and self._presence.is_node_online(cmd.node_id)
                ):
                    # MQTT_PROTOCOL.md §8: one deliberate retry at 50% of ackDeadline, same commandId
                    with self._lock:
                        cmd.retried_once = True
                    retry_payload = {
                        "schemaVersion": 1,
                        "commandId": cmd.command_id,
                        "deviceId": cmd.device_id,
                        "action": "SET_POWER",
                        "params": {"power": cmd.desired_power},
                        "expiresAt": cmd.expires_at,
                        "ttlMs": max(1, cmd.expires_at - now),
                        "seq": cmd.seq,
                    }
                    try:
                        self._mqtt.publish_command(cmd.node_id, retry_payload)
                        transitions.append((cmd.command_id, "RETRIED"))
                    except Exception:
                        pass
        return transitions

    def _mark_command_terminal(
        self,
        *,
        command_id: str,
        device_id: str,
        desired_version: int,
        status: str,
        error_code: str,
        now: int,
    ) -> None:
        with self._lock:
            if command_id in self._in_flight:
                self._in_flight[command_id].status = status
            self._storage.record_processed_command(
                command_id, status, device_id, desired_version, now
            )
        self._rtdb.write_or_buffer(
            dedupe_key=f"cmd_term_{command_id}_{status}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/commands/{command_id}",
            payload={
                "status": status,
                "errorCode": error_code,
                "updatedAt": now,
            },
            priority=PRIORITY_COMMAND,
        )
        self._clear_pending_command(device_id)

    def _reconcile_reported_state(
        self,
        *,
        device_id: str,
        power: str,
        command_id: str,
        ack_version: int,
        now: int,
    ) -> None:
        self._rtdb.write_or_buffer(
            dedupe_key=f"dev_rep_{device_id}_{command_id}_{ack_version}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/devices/{device_id}",
            payload={
                "reportedState": {
                    "power": power,
                    "ackCommandId": command_id,
                    "ackVersion": ack_version,
                    "feedbackMode": "OPEN_LOOP",
                    "reportedAt": now,
                },
                "pendingCommandId": None,
                "lastSeen": now,
                "updatedAt": now,
            },
            priority=PRIORITY_COMMAND,
        )

    def _clear_pending_command(self, device_id: str) -> None:
        self._rtdb.write_or_buffer(
            dedupe_key=f"dev_clear_pending_{device_id}_{self._clock_ms()}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/devices/{device_id}",
            payload={"pendingCommandId": None, "updatedAt": self._clock_ms()},
            priority=PRIORITY_COMMAND,
        )

    def _emit_system_event(
        self,
        level: str,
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
                "category": "COMMAND",
                "code": code,
                "messageKey": message_key,
                "params": params,
                "schemaVersion": 1,
            },
            priority=PRIORITY_SYSTEM,
        )
