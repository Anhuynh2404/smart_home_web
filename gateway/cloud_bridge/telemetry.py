"""Telemetry (DHT22) and PIR motion (HC-SR501) processor (SYS-FR-001, SYS-FR-002, SYS-NFR-011)."""

from __future__ import annotations

import datetime
import threading
import time
from typing import Any, Callable

from .config import BridgeConfig
from .rtdb_adapter import RtdbClientProtocol
from .storage import PRIORITY_SYSTEM, PRIORITY_TELEMETRY
from .validation import validate_motion_payload, validate_telemetry_payload


def utc_hour_bucket(epoch_ms: int) -> str:
    dt = datetime.datetime.fromtimestamp(epoch_ms / 1000.0, tz=datetime.timezone.utc)
    return dt.strftime("%Y%m%d%H")


class TelemetryProcessor:
    """
    Processes MQTT telemetry & motion payloads from ESP32 nodes:
    - Stamps measuredAt/lastSeen using gateway receive time (MQTT_PROTOCOL.md §12).
    - Flags NODE_CLOCK_SKEW if optional node ts drifts > clock_skew_threshold_ms (5s, TC-052).
    - Stores INVALID DHT22 readings with quality=INVALID and excludes them from telemetryHistory/raw.
    - Rate-limits telemetryHistory/raw to <= 1 point/min/sensor (DATABASE_SCHEMA.md §2.11).
    - Appends PIR motion events to telemetryHistory/motion/{sensorId}/{yyyymmddhh}/{ts}.
    """

    def __init__(
        self,
        config: BridgeConfig,
        rtdb: RtdbClientProtocol,
        *,
        sensor_map: dict[tuple[str, str], str] | None = None,
        clock_ms: Callable[[], int] | None = None,
        event_id_factory: Callable[[], str] | None = None,
    ) -> None:
        """
        sensor_map maps (nodeId, kind) -> sensorId, e.g.
        ("node-esp32c3-01", "TEMPERATURE") -> "sensor-temp-01".
        """
        self._config = config
        self._rtdb = rtdb
        self._clock_ms = clock_ms or (lambda: int(time.time() * 1000))
        self._event_id_factory = event_id_factory or self._default_event_id
        self._lock = threading.Lock()
        self._sensor_map: dict[tuple[str, str], str] = dict(
            sensor_map
            or {
                ("node-esp32c3-01", "TEMPERATURE"): "sensor-temp-01",
                ("node-esp32c3-01", "HUMIDITY"): "sensor-hum-01",
                ("node-esp32c3-01", "MOTION"): "sensor-pir-01",
            }
        )
        self._last_raw_history_ms: dict[str, int] = {}
        self._event_counter = 0

    def _default_event_id(self) -> str:
        self._event_counter += 1
        return f"01JTM{self._clock_ms():015d}{self._event_counter:06d}"[:26]

    def register_sensor(self, node_id: str, kind: str, sensor_id: str) -> None:
        with self._lock:
            self._sensor_map[(node_id, kind)] = sensor_id

    def handle_telemetry(self, node_id: str, raw_payload: dict[str, Any]) -> dict[str, str]:
        validated = validate_telemetry_payload(raw_payload)
        now = self._clock_ms()
        self._check_clock_skew(node_id, validated.get("ts"), now)

        outcomes: dict[str, str] = {}
        for kind, key in (("TEMPERATURE", "temperature"), ("HUMIDITY", "humidity")):
            sensor_id = self._sensor_map.get((node_id, kind))
            if not sensor_id:
                continue
            entry = validated[key]
            quality = str(entry["quality"])
            reading: dict[str, Any] = {
                "quality": quality,
                "measuredAt": now,
            }
            if quality == "VALID" and entry["value"] is not None:
                reading["value"] = entry["value"]

            self._rtdb.write_or_buffer(
                dedupe_key=f"sen_{sensor_id}_{validated['seq']}_{now}",
                method="PATCH",
                relative_path=f"homes/{self._config.home_id}/sensors/{sensor_id}",
                payload={
                    "reading": reading,
                    "lastSeen": now,
                    "updatedAt": now,
                },
                priority=PRIORITY_TELEMETRY,
            )

            # History: VALID only, <= 1 point/min/sensor (DATABASE_SCHEMA.md §2.11)
            if quality == "VALID" and entry["value"] is not None:
                should_store = False
                with self._lock:
                    prev = self._last_raw_history_ms.get(sensor_id, -10**12)
                    if now - prev >= self._config.raw_history_min_interval_ms:
                        self._last_raw_history_ms[sensor_id] = now
                        should_store = True
                if should_store:
                    bucket = utc_hour_bucket(now)
                    self._rtdb.write_or_buffer(
                        dedupe_key=f"hist_raw_{sensor_id}_{bucket}_{now}",
                        method="PUT",
                        relative_path=(
                            f"homes/{self._config.home_id}/telemetryHistory/raw/"
                            f"{sensor_id}/{bucket}/{now}"
                        ),
                        payload={"v": entry["value"], "q": "VALID"},
                        priority=PRIORITY_TELEMETRY,
                    )
            outcomes[kind] = quality
        return outcomes

    def handle_motion(self, node_id: str, raw_payload: dict[str, Any]) -> str | None:
        validated = validate_motion_payload(raw_payload)
        now = self._clock_ms()
        self._check_clock_skew(node_id, validated.get("ts"), now)

        sensor_id = self._sensor_map.get((node_id, "MOTION"))
        if not sensor_id:
            return None

        state = str(validated["state"])
        self._rtdb.write_or_buffer(
            dedupe_key=f"sen_motion_{sensor_id}_{validated['seq']}_{now}",
            method="PATCH",
            relative_path=f"homes/{self._config.home_id}/sensors/{sensor_id}",
            payload={
                "reading": {
                    "state": state,
                    "quality": "VALID",
                    "measuredAt": now,
                },
                "lastSeen": now,
                "updatedAt": now,
            },
            priority=PRIORITY_TELEMETRY,
        )

        bucket = utc_hour_bucket(now)
        self._rtdb.write_or_buffer(
            dedupe_key=f"hist_motion_{sensor_id}_{bucket}_{now}_{validated['seq']}",
            method="PUT",
            relative_path=(
                f"homes/{self._config.home_id}/telemetryHistory/motion/"
                f"{sensor_id}/{bucket}/{now}"
            ),
            payload={"state": state},
            priority=PRIORITY_TELEMETRY,
        )
        return state

    def _check_clock_skew(self, node_id: str, node_ts: Any, now_ms: int) -> None:
        if not isinstance(node_ts, int) or isinstance(node_ts, bool):
            return
        skew_ms = abs(now_ms - node_ts)
        if skew_ms > self._config.clock_skew_threshold_ms:
            event_id = self._event_id_factory()
            self._rtdb.write_or_buffer(
                dedupe_key=f"skew_{node_id}_{event_id}",
                method="PUT",
                relative_path=f"homes/{self._config.home_id}/systemEvents/{event_id}",
                payload={
                    "eventId": event_id,
                    "ts": now_ms,
                    "level": "WARNING",
                    "source": "GATEWAY",
                    "category": "SYSTEM",
                    "code": "NODE_CLOCK_SKEW",
                    "messageKey": "event.node_clock_skew",
                    "params": {"nodeId": node_id, "skewMs": skew_ms},
                    "schemaVersion": 1,
                },
                priority=PRIORITY_SYSTEM,
            )
