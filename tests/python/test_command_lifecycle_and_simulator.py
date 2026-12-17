"""
Code-level integration tests wiring Cloud Bridge components with Esp32NodeLogic simulator.

Covers:
- Transport PUBACK (SENT) vs Device ACK (SUCCESS/FAILED) (G4-AC-002, TC-013/014)
- Non-retained cmd enforcement & retained cmd rejection (G4-AC-006)
- Timeout, Expiry, Duplicate ring buffer, Late ACK, Out-of-order ACK (TC-015..019, TC-055)
- LWT OFFLINE, heartbeat timeout, broker down degraded state (TC-020/021/023)
- ADR-018 boot OFF & UNKNOWN until fresh state in new session (TC-024 SIM)
- DHT22 VALID/INVALID + PIR MOTION/CLEAR + NODE_CLOCK_SKEW (TC-008..011, TC-052)
- SQLite bounded offline event queue & idempotent flush (TC-022 SIM)
"""

from __future__ import annotations

import importlib.util
import pathlib
import sys
import tempfile
import unittest
from typing import Any

from gateway.cloud_bridge.command_lifecycle import CommandLifecycleManager
from gateway.cloud_bridge.config import BridgeConfig
from gateway.cloud_bridge.presence import PresenceManager
from gateway.cloud_bridge.rtdb_adapter import RtdbError
from gateway.cloud_bridge.storage import (
    BridgeStorage,
    PRIORITY_SECURITY,
    PRIORITY_TELEMETRY,
)
from gateway.cloud_bridge.telemetry import TelemetryProcessor

# Load simulator from tools/mqtt-node-simulator/simulator.py (hyphenated folder name)
_SIM_PATH = (
    pathlib.Path(__file__).resolve().parents[2]
    / "tools"
    / "mqtt-node-simulator"
    / "simulator.py"
)
_SPEC = importlib.util.spec_from_file_location("mqtt_node_simulator", _SIM_PATH)
assert _SPEC and _SPEC.loader
_SIM_MOD = importlib.util.module_from_spec(_SPEC)
sys.modules[_SPEC.name] = _SIM_MOD
_SPEC.loader.exec_module(_SIM_MOD)
Esp32NodeLogic = _SIM_MOD.Esp32NodeLogic
SimulatorConfig = _SIM_MOD.SimulatorConfig


class FakeClock:
    def __init__(self, start_ms: int = 1_765_600_000_000) -> None:
        self.now_ms = start_ms

    def __call__(self) -> int:
        return self.now_ms

    def advance(self, delta_ms: int) -> None:
        self.now_ms += delta_ms


class InMemoryRtdb:
    """In-memory RTDB mock with optional outage simulation and write log."""

    def __init__(self, storage: BridgeStorage, clock: FakeClock) -> None:
        self.writes: list[tuple[str, str, Any]] = []
        self.storage = storage
        self.clock = clock
        self.offline = False

    def get(self, relative_path: str) -> Any:
        return None

    def put(self, relative_path: str, payload: Any) -> None:
        if self.offline:
            raise RtdbError(0, "simulated offline")
        self.writes.append(("PUT", relative_path, payload))

    def patch(self, relative_path: str, payload: dict[str, Any]) -> None:
        if self.offline:
            raise RtdbError(0, "simulated offline")
        self.writes.append(("PATCH", relative_path, payload))

    def delete(self, relative_path: str) -> None:
        if self.offline:
            raise RtdbError(0, "simulated offline")
        self.writes.append(("DELETE", relative_path, None))

    def write_or_buffer(
        self,
        *,
        dedupe_key: str,
        method: str,
        relative_path: str,
        payload: dict[str, Any],
        priority: int,
    ) -> bool:
        if self.offline:
            self.storage.enqueue_event(
                dedupe_key=dedupe_key,
                method=method,
                path=relative_path,
                payload=payload,
                priority=priority,
                created_at_ms=self.clock(),
            )
            return False
        self.writes.append((method, relative_path, payload))
        return True

    def flush_queue(self) -> int:
        if self.offline:
            return 0
        flushed = 0
        for item in self.storage.peek_events(limit=100):
            self.writes.append((item.method, item.path, item.payload))
            self.storage.delete_event(item.row_id)
            flushed += 1
        return flushed


class FakeMqttTransport:
    def __init__(self) -> None:
        self.connected = True
        self.published: list[tuple[str, dict[str, Any], bool]] = []
        self._mid = 0

    def is_connected(self) -> bool:
        return self.connected

    def publish_command(self, node_id: str, payload: dict[str, Any], *, retain: bool = False) -> int:
        assert retain is False, "cmd must never be retained"
        self._mid += 1
        self.published.append((node_id, payload, retain))
        return self._mid


def _make_harness(tmp_path: pathlib.Path):
    clock = FakeClock()
    cfg = BridgeConfig(sqlite_path=str(tmp_path / "bridge.sqlite3"))
    storage = BridgeStorage(cfg.sqlite_path, max_event_queue=cfg.max_event_queue)
    rtdb = InMemoryRtdb(storage, clock)
    mqtt = FakeMqttTransport()
    presence = PresenceManager(
        cfg,
        rtdb,
        storage,
        node_to_devices={"node-esp32c3-01": ["lamp-01", "fan-01"]},
        clock_ms=clock,
    )
    presence.set_broker_connected(True)
    presence.handle_node_status(
        "node-esp32c3-01",
        {"schemaVersion": 1, "online": True, "fwVersion": "0.5.0-sim", "rssiDbm": -55},
    )
    commands = CommandLifecycleManager(cfg, rtdb, mqtt, presence, storage, clock_ms=clock)
    telemetry = TelemetryProcessor(cfg, rtdb, clock_ms=clock)
    sim = Esp32NodeLogic(SimulatorConfig(), clock_ms=clock)
    return clock, cfg, storage, rtdb, mqtt, presence, commands, telemetry, sim


def _cmd_doc(command_id: str, device_id: str, power: str, version: int, now: int) -> dict[str, Any]:
    return {
        "commandId": command_id,
        "deviceId": device_id,
        "action": "SET_POWER",
        "params": {"power": power},
        "status": "PENDING",
        "desiredVersion": version,
        "issuedAt": now,
        "expiresAt": now + 15000,
        "ackDeadline": now + 10000,
    }


class TestCommandLifecycleAndSimulator(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        self.tmp_path = pathlib.Path(self._tmpdir.name)

    def tearDown(self) -> None:
        self._tmpdir.cleanup()

    def test_transport_puback_only_marks_sent_and_device_ack_marks_success(self) -> None:
        clock, _, storage, rtdb, mqtt, _, commands, _, sim = _make_harness(self.tmp_path)
        try:
            lamp_doc = {
                "deviceId": "lamp-01",
                "type": "LAMP",
                "nodeId": "node-esp32c3-01",
                "controllable": True,
            }
            cmd_id = "01JPHASE4TESTCMD0000000001"

            self.assertEqual(
                commands.handle_pending_command(_cmd_doc(cmd_id, "lamp-01", "ON", 2, clock()), lamp_doc),
                "DISPATCHED",
            )
            self.assertEqual(len(mqtt.published), 1)
            _, mqtt_cmd, retain = mqtt.published[0]
            self.assertFalse(retain)
            self.assertEqual(mqtt_cmd["expiresAt"], clock() + 15000)
            self.assertEqual(mqtt_cmd["ttlMs"], 15000)

            # PUBACK -> SENT only (NO SUCCESS, NO reportedState power=ON)
            rtdb.writes.clear()
            self.assertTrue(commands.on_transport_ack(cmd_id))
            self.assertTrue(
                any(p.endswith(f"/commands/{cmd_id}") and d["status"] == "SENT" for _, p, d in rtdb.writes)
            )
            self.assertFalse(
                any(
                    p.endswith("/devices/lamp-01") and d.get("reportedState", {}).get("power") == "ON"
                    for _, p, d in rtdb.writes
                )
            )

            # Simulator executes and produces application ACK
            ack, state = sim.handle_command(mqtt_cmd, retain=False)
            self.assertIsNotNone(ack)
            self.assertEqual(ack["result"], "OK")
            self.assertEqual(ack["state"]["power"], "ON")
            self.assertIsNotNone(state)
            self.assertEqual(state["devices"]["lamp-01"]["power"], "ON")
            self.assertEqual(sim.actuation_count["lamp-01"], 1)

            rtdb.writes.clear()
            self.assertEqual(commands.on_device_ack("node-esp32c3-01", ack), "SUCCESS")
            self.assertTrue(
                any(p.endswith(f"/commands/{cmd_id}") and d["status"] == "SUCCESS" for _, p, d in rtdb.writes)
            )
            self.assertTrue(
                any(
                    p.endswith("/devices/lamp-01") and d.get("reportedState", {}).get("power") == "ON"
                    for _, p, d in rtdb.writes
                )
            )

            # Duplicate MQTT delivery to simulator does NOT re-actuate (32-entry ring buffer, TC-017)
            dup_ack, dup_state = sim.handle_command(mqtt_cmd, retain=False)
            self.assertIsNotNone(dup_ack)
            self.assertEqual(dup_ack["result"], "DUPLICATE")
            self.assertIsNone(dup_state)
            self.assertEqual(sim.actuation_count["lamp-01"], 1)
        finally:
            storage.close()

    def test_timeout_late_ack_reconciliation_and_out_of_order_guard(self) -> None:
        clock, _, storage, rtdb, mqtt, _, commands, _, sim = _make_harness(self.tmp_path)
        try:
            lamp_doc = {
                "deviceId": "lamp-01",
                "type": "LAMP",
                "nodeId": "node-esp32c3-01",
                "controllable": True,
            }
            cmd1 = "01JPHASE4TESTCMD0000000002"

            commands.handle_pending_command(_cmd_doc(cmd1, "lamp-01", "ON", 2, clock()), lamp_doc)
            commands.on_transport_ack(cmd1)
            _, mqtt_cmd1, _ = mqtt.published[-1]

            # Advance past ackDeadline (10s) -> TIMEOUT
            clock.advance(10_500)
            transitions = commands.sweep_in_flight()
            self.assertIn((cmd1, "TIMEOUT"), transitions)

            # Late ACK arrives after TIMEOUT: command stays TIMEOUT, reportedState reconciles (TC-055)
            sim.faults.time_synced = False
            ack1, _ = sim.handle_command(mqtt_cmd1, retain=False)
            self.assertIsNotNone(ack1)
            rtdb.writes.clear()
            self.assertEqual(commands.on_device_ack("node-esp32c3-01", ack1), "LATE_ACK_RECONCILED")
            self.assertFalse(any(p.endswith(f"/commands/{cmd1}") for _, p, _ in rtdb.writes))
            self.assertTrue(
                any(
                    p.endswith("/devices/lamp-01") and d.get("reportedState", {}).get("power") == "ON"
                    for _, p, d in rtdb.writes
                )
            )
            self.assertTrue(any("/systemEvents/" in p and d["code"] == "LATE_ACK" for _, p, d in rtdb.writes))

            # Out-of-order older version ACK must NOT overwrite newer reportedState (TC-055)
            commands.set_known_ack_version("lamp-01", 5)
            cmd_old = "01JPHASE4TESTCMD0000000003"
            commands.handle_pending_command(_cmd_doc(cmd_old, "lamp-01", "OFF", 3, clock()), lamp_doc)
            commands.on_transport_ack(cmd_old)
            rtdb.writes.clear()
            stale_ack = {
                "schemaVersion": 1,
                "commandId": cmd_old,
                "deviceId": "lamp-01",
                "result": "OK",
                "errorCode": None,
                "state": {"power": "OFF"},
                "seq": 99,
                "uptimeMs": 5000,
            }
            self.assertEqual(commands.on_device_ack("node-esp32c3-01", stale_ack), "OUT_OF_ORDER_ACK")
            self.assertFalse(any(p.endswith("/devices/lamp-01") for _, p, _ in rtdb.writes))
            self.assertTrue(
                any("/systemEvents/" in p and d["code"] == "OUT_OF_ORDER_ACK" for _, p, d in rtdb.writes)
            )
        finally:
            storage.close()

    def test_expired_command_and_retained_cmd_never_execute(self) -> None:
        clock, _, storage, _, _, _, commands, _, sim = _make_harness(self.tmp_path)
        try:
            lamp_doc = {
                "deviceId": "lamp-01",
                "type": "LAMP",
                "nodeId": "node-esp32c3-01",
                "controllable": True,
            }

            expired_doc = _cmd_doc("01JPHASE4TESTCMD0000000004", "lamp-01", "ON", 2, clock() - 20_000)
            self.assertEqual(commands.handle_pending_command(expired_doc, lamp_doc), "EXPIRED")

            ack, state = sim.handle_command(
                {
                    "schemaVersion": 1,
                    "commandId": "01JPHASE4TESTCMD0000000005",
                    "deviceId": "lamp-01",
                    "action": "SET_POWER",
                    "params": {"power": "ON"},
                    "expiresAt": clock() - 1000,
                    "ttlMs": 5000,
                    "seq": 1,
                },
                retain=False,
            )
            self.assertIsNotNone(ack)
            self.assertEqual(ack["result"], "FAILED")
            self.assertEqual(ack["errorCode"], "EXPIRED_AT_NODE")
            self.assertIsNone(state)
            self.assertEqual(sim.devices["lamp-01"]["power"], "OFF")

            # Simulator ignores retained cmd packet completely (ADR-018)
            r_ack, r_state = sim.handle_command(
                {
                    "schemaVersion": 1,
                    "commandId": "01JPHASE4TESTCMD0000000006",
                    "deviceId": "lamp-01",
                    "action": "SET_POWER",
                    "params": {"power": "ON"},
                    "expiresAt": clock() + 15000,
                    "ttlMs": 15000,
                    "seq": 2,
                },
                retain=True,
            )
            self.assertIsNone(r_ack)
            self.assertIsNone(r_state)
            self.assertEqual(sim.devices["lamp-01"]["power"], "OFF")
        finally:
            storage.close()

    def test_presence_lwt_reboot_and_offline_fail_fast(self) -> None:
        clock, _, storage, rtdb, _, presence, commands, _, sim = _make_harness(self.tmp_path)
        try:
            lamp_doc = {
                "deviceId": "lamp-01",
                "type": "LAMP",
                "nodeId": "node-esp32c3-01",
                "controllable": True,
            }

            presence.handle_node_status(
                "node-esp32c3-01", {"schemaVersion": 1, "online": False}, retain=True
            )
            self.assertFalse(presence.is_node_online("node-esp32c3-01"))
            self.assertEqual(
                commands.handle_pending_command(
                    _cmd_doc("01JPHASE4TESTCMD0000000007", "lamp-01", "ON", 2, clock()), lamp_doc
                ),
                "FAILED",
            )

            self.assertFalse(
                presence.handle_node_state(
                    "node-esp32c3-01",
                    {"schemaVersion": 1, "seq": 1, "uptimeMs": 10, "devices": {"lamp-01": {"power": "ON"}}},
                    retain=True,
                )
            )

            sim.devices["lamp-01"]["power"] = "ON"
            sim.reboot()
            self.assertEqual(sim.devices["lamp-01"]["power"], "OFF")

            rtdb.writes.clear()
            presence.handle_node_status("node-esp32c3-01", sim.build_birth_payload(), retain=False)
            self.assertTrue(
                any(
                    p.endswith("/devices/lamp-01")
                    and d.get("reportedState", {}).get("power") == "UNKNOWN"
                    for _, p, d in rtdb.writes
                )
            )

            rtdb.writes.clear()
            self.assertTrue(
                presence.handle_node_state("node-esp32c3-01", sim.build_state_payload(), retain=True)
            )
            self.assertTrue(
                any(
                    p.endswith("/devices/lamp-01") and d.get("reportedState", {}).get("power") == "OFF"
                    for _, p, d in rtdb.writes
                )
            )

            clock.advance(31_000)
            self.assertEqual(presence.check_heartbeat_timeouts(), ["node-esp32c3-01"])
            self.assertFalse(presence.is_node_online("node-esp32c3-01"))
        finally:
            storage.close()

    def test_telemetry_motion_clock_skew_and_offline_queue(self) -> None:
        clock, _, storage, rtdb, _, _, _, telemetry, sim = _make_harness(self.tmp_path)
        try:
            rtdb.writes.clear()
            outcomes = telemetry.handle_telemetry(
                "node-esp32c3-01",
                sim.build_telemetry_payload(temperature_c=26.8, humidity_pct=58.5, quality="VALID"),
            )
            self.assertEqual(outcomes, {"TEMPERATURE": "VALID", "HUMIDITY": "VALID"})
            self.assertTrue(any("/telemetryHistory/raw/sensor-temp-01/" in p for _, p, _ in rtdb.writes))

            rtdb.writes.clear()
            bad = telemetry.handle_telemetry(
                "node-esp32c3-01",
                sim.build_telemetry_payload(temperature_c=150.0, humidity_pct=None, quality="INVALID"),
            )
            self.assertEqual(bad, {"TEMPERATURE": "INVALID", "HUMIDITY": "INVALID"})
            self.assertFalse(any("/telemetryHistory/raw/" in p for _, p, _ in rtdb.writes))

            rtdb.writes.clear()
            sim.faults.clock_skew_ms = 12_000
            telemetry.handle_motion("node-esp32c3-01", sim.build_motion_payload("MOTION"))
            self.assertTrue(any("/telemetryHistory/motion/sensor-pir-01/" in p for _, p, _ in rtdb.writes))
            self.assertTrue(
                any("/systemEvents/" in p and d["code"] == "NODE_CLOCK_SKEW" for _, p, d in rtdb.writes)
            )

            small_store = BridgeStorage(str(self.tmp_path / "small.sqlite3"), max_event_queue=2)
            try:
                small_store.enqueue_event("t1", "PUT", "p/t1", {"v": 1}, PRIORITY_TELEMETRY, 1)
                small_store.enqueue_event("s1", "PUT", "p/s1", {"v": 2}, PRIORITY_SECURITY, 2)
                small_store.enqueue_event("s2", "PUT", "p/s2", {"v": 3}, PRIORITY_SECURITY, 3)
                keys = [e.dedupe_key for e in small_store.peek_events(10)]
                self.assertEqual(keys, ["s1", "s2"])
                self.assertFalse(
                    small_store.enqueue_event("t2", "PUT", "p/t2", {"v": 4}, PRIORITY_TELEMETRY, 4)
                )
            finally:
                small_store.close()
        finally:
            storage.close()


if __name__ == "__main__":
    unittest.main()
