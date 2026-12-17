"""
Phase 4 ESP32-C3 MQTT 3.1.1 Node Simulator (Simulation-First, Loopback-Only).

Kept strictly separate from `tools/mock-gateway/` (Phase 3 regression harness).
Implements MQTT_PROTOCOL.md & ADR-018:
- Loopback broker only (127.0.0.1 / localhost).
- clean_session=True so Mosquitto never buffers/replays stale cmd across disconnects.
- Boot state OFF for lamp-01 and fan-01 (ADR-018); publishes birth status + retained state.
- 32-entry commandId dedupe ring buffer (returns DUPLICATE without re-actuating).
- Dual expiry enforcement: absolute expiresAt (when NTP-synced) + relative ttlMs.
- Rejects door/unlock targets, unsupported actions, biometric keys, and retained cmds.
"""

from __future__ import annotations

import collections
import json
import os
import threading
import time
from dataclasses import dataclass, field
from typing import Any, Callable

from gateway.cloud_bridge.config import assert_loopback_host
from gateway.cloud_bridge.validation import (
    ContractViolationError,
    is_door_device_id,
    parse_mqtt_json,
)

try:
    import paho.mqtt.client as paho_mqtt
except ImportError:  # pragma: no cover
    paho_mqtt = None  # type: ignore[assignment]


@dataclass
class SimulatorFaults:
    """Deterministic fault-injection switches for Phase 4 qualification tests."""

    drop_ack: bool = False
    ack_delay_ms: int = 0
    fail_with_error: str | None = None  # e.g. "HW_FAULT" | "DEVICE_BUSY"
    clock_skew_ms: int = 0
    time_synced: bool = True


@dataclass(frozen=True)
class SimulatorConfig:
    home_id: str = "home-demo-01"
    node_id: str = "node-esp32c3-01"
    mqtt_host: str = "127.0.0.1"
    mqtt_port: int = 1883
    mqtt_username: str = "node-esp32c3-01"
    mqtt_password: str = ""
    fw_version: str = "0.5.0-sim"
    rssi_dbm: int = -55
    keepalive_s: int = 30
    telemetry_interval_s: float = 10.0
    heartbeat_interval_s: float = 10.0

    def __post_init__(self) -> None:
        assert_loopback_host(self.mqtt_host, "simulator.mqtt_host")
        if not (1 <= self.mqtt_port <= 65535):
            raise ValueError(f"Invalid mqtt_port {self.mqtt_port}")

    @classmethod
    def from_env(cls) -> "SimulatorConfig":
        node_id = os.environ.get("SIM_NODE_ID", "node-esp32c3-01")
        return cls(
            home_id=os.environ.get("SMARTHOME_HOME_ID", "home-demo-01"),
            node_id=node_id,
            mqtt_host=os.environ.get("MQTT_BROKER_HOST", "127.0.0.1"),
            mqtt_port=int(os.environ.get("MQTT_BROKER_PORT", "1883")),
            mqtt_username=os.environ.get("SIM_MQTT_USERNAME", node_id),
            mqtt_password=os.environ.get("SIM_MQTT_PASSWORD", ""),
        )


@dataclass
class _StoredCommandOutcome:
    command_id: str
    result: str
    error_code: str | None
    power: str | None


class Esp32NodeLogic:
    """
    Pure, deterministic ESP32-C3 node protocol engine (testable with or without a live broker).
    """

    RING_BUFFER_SIZE = 32

    def __init__(
        self,
        config: SimulatorConfig,
        *,
        clock_ms: Callable[[], int] | None = None,
        faults: SimulatorFaults | None = None,
    ) -> None:
        self.config = config
        self.faults = faults or SimulatorFaults()
        self._clock_ms = clock_ms or (lambda: int(time.time() * 1000))
        self._boot_ms = self._clock_ms()
        # ADR-018: Node boots with all MOSFET loads OFF
        self.devices: dict[str, dict[str, str]] = {
            "lamp-01": {"power": "OFF"},
            "fan-01": {"power": "OFF"},
        }
        self.actuation_count: dict[str, int] = {"lamp-01": 0, "fan-01": 0}
        self._ring_order: collections.deque[str] = collections.deque(maxlen=self.RING_BUFFER_SIZE)
        self._ring_map: dict[str, _StoredCommandOutcome] = {}
        self._last_cmd_seq: int = 0
        self._outbound_seq: int = 0
        self._last_command_id: str | None = None

    @property
    def topic_prefix(self) -> str:
        return f"sh/v1/{self.config.home_id}/node/{self.config.node_id}"

    def uptime_ms(self) -> int:
        return max(0, self._clock_ms() - self._boot_ms)

    def _next_outbound_seq(self) -> int:
        self._outbound_seq += 1
        return self._outbound_seq

    def reboot(self) -> None:
        """ADR-018: Simulate MCU reset — MOSFET outputs OFF, RAM ring buffer & seq cleared."""
        self._boot_ms = self._clock_ms()
        self.devices = {
            "lamp-01": {"power": "OFF"},
            "fan-01": {"power": "OFF"},
        }
        self._ring_order.clear()
        self._ring_map.clear()
        self._last_cmd_seq = 0
        self._outbound_seq = 0
        self._last_command_id = None

    def build_lwt_payload(self) -> dict[str, Any]:
        return {"schemaVersion": 1, "online": False}

    def build_birth_payload(self) -> dict[str, Any]:
        return {
            "schemaVersion": 1,
            "online": True,
            "fwVersion": self.config.fw_version,
            "rssiDbm": self.config.rssi_dbm,
        }

    def build_state_payload(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "schemaVersion": 1,
            "seq": self._next_outbound_seq(),
            "uptimeMs": self.uptime_ms(),
            "devices": {k: dict(v) for k, v in self.devices.items()},
        }
        if self._last_command_id:
            payload["lastCommandId"] = self._last_command_id
        return payload

    def build_heartbeat_payload(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "schemaVersion": 1,
            "seq": self._next_outbound_seq(),
            "uptimeMs": self.uptime_ms(),
            "rssiDbm": self.config.rssi_dbm,
        }
        if self.faults.clock_skew_ms != 0:
            payload["ts"] = self._clock_ms() + self.faults.clock_skew_ms
        return payload

    def build_telemetry_payload(
        self,
        *,
        temperature_c: float | None = 27.4,
        humidity_pct: float | None = 61.2,
        quality: str = "VALID",
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "schemaVersion": 1,
            "seq": self._next_outbound_seq(),
            "uptimeMs": self.uptime_ms(),
            "quality": quality,
        }
        if temperature_c is not None:
            payload["temperatureC"] = temperature_c
        if humidity_pct is not None:
            payload["humidityPct"] = humidity_pct
        if self.faults.clock_skew_ms != 0:
            payload["ts"] = self._clock_ms() + self.faults.clock_skew_ms
        return payload

    def build_motion_payload(self, state: str = "MOTION") -> dict[str, Any]:
        payload: dict[str, Any] = {
            "schemaVersion": 1,
            "seq": self._next_outbound_seq(),
            "uptimeMs": self.uptime_ms(),
            "state": state,
        }
        if self.faults.clock_skew_ms != 0:
            payload["ts"] = self._clock_ms() + self.faults.clock_skew_ms
        return payload

    def handle_command(
        self,
        raw_payload: bytes | str | dict[str, Any],
        *,
        retain: bool = False,
        received_at_ms: int | None = None,
    ) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
        """
        Process an incoming MQTT cmd packet.
        Returns (ack_payload_or_None, state_payload_or_None).
        """
        # Defense-in-depth: never execute a retained command (ADR-018, MQTT_PROTOCOL.md §4)
        if retain:
            return None, None

        try:
            cmd = (
                raw_payload
                if isinstance(raw_payload, dict)
                else parse_mqtt_json(raw_payload)
            )
        except ContractViolationError:
            return None, None

        command_id = str(cmd.get("commandId", ""))
        device_id = str(cmd.get("deviceId", ""))
        action = cmd.get("action")
        params = cmd.get("params") or {}
        desired_power = params.get("power") if isinstance(params, dict) else None
        expires_at = cmd.get("expiresAt")
        ttl_ms = cmd.get("ttlMs")
        cmd_seq = cmd.get("seq")

        now = self._clock_ms()
        recv_ms = received_at_ms if received_at_ms is not None else now

        # 1. Deduplicate via 32-entry ring buffer (MQTT_PROTOCOL.md §8)
        if command_id in self._ring_map:
            stored = self._ring_map[command_id]
            ack = self._make_ack(
                command_id=command_id,
                device_id=device_id,
                result="DUPLICATE",
                error_code=stored.error_code,
                power=stored.power,
            )
            return (None if self.faults.drop_ack else ack), None

        # 2. Target & action validation (forbid door/unlock and unsupported devices)
        if (
            is_door_device_id(device_id)
            or device_id not in self.devices
            or action != "SET_POWER"
            or desired_power not in ("ON", "OFF")
        ):
            ack = self._make_ack(
                command_id=command_id,
                device_id=device_id,
                result="REJECTED",
                error_code="UNSUPPORTED",
                power=None,
            )
            self._remember(command_id, "REJECTED", "UNSUPPORTED", None)
            return (None if self.faults.drop_ack else ack), None

        # 3. Dual expiry defense (MQTT_PROTOCOL.md §5): absolute expiresAt + relative ttlMs
        expired_abs = (
            self.faults.time_synced
            and isinstance(expires_at, int)
            and not isinstance(expires_at, bool)
            and now > expires_at
        )
        expired_rel = (
            isinstance(ttl_ms, int)
            and not isinstance(ttl_ms, bool)
            and (now - recv_ms) > ttl_ms
        )
        if expired_abs or expired_rel:
            ack = self._make_ack(
                command_id=command_id,
                device_id=device_id,
                result="FAILED",
                error_code="EXPIRED_AT_NODE",
                power=self.devices[device_id]["power"],
            )
            self._remember(command_id, "FAILED", "EXPIRED_AT_NODE", self.devices[device_id]["power"])
            return (None if self.faults.drop_ack else ack), None

        # 4. Monotonic seq ordering check (MQTT_PROTOCOL.md §8)
        if isinstance(cmd_seq, int) and not isinstance(cmd_seq, bool):
            if cmd_seq <= self._last_cmd_seq:
                ack = self._make_ack(
                    command_id=command_id,
                    device_id=device_id,
                    result="REJECTED",
                    error_code="INVALID_PARAMS",
                    power=self.devices[device_id]["power"],
                )
                self._remember(
                    command_id, "REJECTED", "INVALID_PARAMS", self.devices[device_id]["power"]
                )
                return (None if self.faults.drop_ack else ack), None
            self._last_cmd_seq = cmd_seq

        # 5. Optional injected hardware fault
        if self.faults.fail_with_error:
            err = self.faults.fail_with_error
            ack = self._make_ack(
                command_id=command_id,
                device_id=device_id,
                result="FAILED",
                error_code=err,
                power=self.devices[device_id]["power"],
            )
            self._remember(command_id, "FAILED", err, self.devices[device_id]["power"])
            return (None if self.faults.drop_ack else ack), None

        # 6. Execute GPIO/MOSFET state change (open-loop simulated)
        self.devices[device_id]["power"] = str(desired_power)
        self.actuation_count[device_id] = self.actuation_count.get(device_id, 0) + 1
        self._last_command_id = command_id
        self._remember(command_id, "OK", None, str(desired_power))

        ack = self._make_ack(
            command_id=command_id,
            device_id=device_id,
            result="OK",
            error_code=None,
            power=str(desired_power),
        )
        state = self.build_state_payload()
        if self.faults.drop_ack:
            return None, None
        return ack, state

    def _make_ack(
        self,
        *,
        command_id: str,
        device_id: str,
        result: str,
        error_code: str | None,
        power: str | None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "schemaVersion": 1,
            "commandId": command_id,
            "deviceId": device_id,
            "result": result,
            "errorCode": error_code,
            "seq": self._next_outbound_seq(),
            "uptimeMs": self.uptime_ms(),
        }
        if power in ("ON", "OFF"):
            payload["state"] = {"power": power}
        return payload

    def _remember(
        self, command_id: str, result: str, error_code: str | None, power: str | None
    ) -> None:
        if len(self._ring_order) == self.RING_BUFFER_SIZE:
            evicted = self._ring_order.popleft()
            self._ring_map.pop(evicted, None)
        self._ring_order.append(command_id)
        self._ring_map[command_id] = _StoredCommandOutcome(
            command_id=command_id,
            result=result,
            error_code=error_code,
            power=power,
        )


class Esp32MqttSimulator:
    """Live local-Mosquitto wrapper around Esp32NodeLogic (clean_session=True)."""

    def __init__(
        self,
        config: SimulatorConfig,
        faults: SimulatorFaults | None = None,
    ) -> None:
        self.config = config
        self.logic = Esp32NodeLogic(config, faults=faults)
        self._client: Any = None
        self._stop_event = threading.Event()

    def start(self) -> None:
        if paho_mqtt is None:
            raise RuntimeError("paho-mqtt is required to run Esp32MqttSimulator against Mosquitto.")

        callback_api = getattr(paho_mqtt, "CallbackAPIVersion", None)
        if callback_api is not None:
            client = paho_mqtt.Client(
                callback_api_version=callback_api.VERSION2,
                client_id=self.config.node_id,
                clean_session=True,  # Mandatory per MQTT_PROTOCOL.md §1 & ADR-017
                protocol=paho_mqtt.MQTTv311,
            )
        else:  # pragma: no cover
            client = paho_mqtt.Client(
                client_id=self.config.node_id,
                clean_session=True,
                protocol=paho_mqtt.MQTTv311,
            )

        if self.config.mqtt_username:
            client.username_pw_set(self.config.mqtt_username, self.config.mqtt_password)

        client.will_set(
            f"{self.logic.topic_prefix}/status",
            payload=json.dumps(self.logic.build_lwt_payload(), separators=(",", ":")),
            qos=1,
            retain=True,
        )
        client.reconnect_delay_set(min_delay=1, max_delay=30)
        client.on_connect = self._on_connect
        client.on_message = self._on_message
        self._client = client
        client.connect(
            self.config.mqtt_host,
            self.config.mqtt_port,
            keepalive=self.config.keepalive_s,
        )
        client.loop_start()

    def stop(self) -> None:
        self._stop_event.set()
        if self._client is not None:
            self._client.publish(
                f"{self.logic.topic_prefix}/status",
                payload=json.dumps(self.logic.build_lwt_payload(), separators=(",", ":")),
                qos=1,
                retain=True,
            )
            self._client.disconnect()
            self._client.loop_stop()

    def simulate_reboot(self) -> None:
        """Reset outputs to OFF (ADR-018) and republish birth + retained state."""
        self.logic.reboot()
        if self._client is not None:
            self._publish_birth_and_state()

    def publish_telemetry(
        self,
        *,
        temperature_c: float | None = 27.4,
        humidity_pct: float | None = 61.2,
        quality: str = "VALID",
    ) -> None:
        if self._client is None:
            return
        payload = self.logic.build_telemetry_payload(
            temperature_c=temperature_c, humidity_pct=humidity_pct, quality=quality
        )
        self._client.publish(
            f"{self.logic.topic_prefix}/telemetry",
            payload=json.dumps(payload, separators=(",", ":")),
            qos=0,
            retain=False,
        )

    def publish_motion(self, state: str = "MOTION") -> None:
        if self._client is None:
            return
        payload = self.logic.build_motion_payload(state=state)
        self._client.publish(
            f"{self.logic.topic_prefix}/motion",
            payload=json.dumps(payload, separators=(",", ":")),
            qos=1,
            retain=False,
        )

    def publish_heartbeat(self) -> None:
        if self._client is None:
            return
        payload = self.logic.build_heartbeat_payload()
        self._client.publish(
            f"{self.logic.topic_prefix}/heartbeat",
            payload=json.dumps(payload, separators=(",", ":")),
            qos=0,
            retain=False,
        )

    def _on_connect(self, client: Any, userdata: Any, flags: Any, rc: Any, *args: Any) -> None:
        ok = rc == 0 or getattr(rc, "value", 1) == 0
        if ok:
            client.subscribe(f"{self.logic.topic_prefix}/cmd", qos=1)
            self._publish_birth_and_state()

    def _publish_birth_and_state(self) -> None:
        self._client.publish(
            f"{self.logic.topic_prefix}/status",
            payload=json.dumps(self.logic.build_birth_payload(), separators=(",", ":")),
            qos=1,
            retain=True,
        )
        self._client.publish(
            f"{self.logic.topic_prefix}/state",
            payload=json.dumps(self.logic.build_state_payload(), separators=(",", ":")),
            qos=1,
            retain=True,
        )

    def _on_message(self, client: Any, userdata: Any, msg: Any) -> None:
        ack, state = self.logic.handle_command(msg.payload, retain=bool(msg.retain))
        if self.logic.faults.ack_delay_ms > 0:
            time.sleep(self.logic.faults.ack_delay_ms / 1000.0)
        if ack is not None:
            client.publish(
                f"{self.logic.topic_prefix}/ack",
                payload=json.dumps(ack, separators=(",", ":")),
                qos=1,
                retain=False,
            )
        if state is not None:
            client.publish(
                f"{self.logic.topic_prefix}/state",
                payload=json.dumps(state, separators=(",", ":")),
                qos=1,
                retain=True,
            )
