"""CLI runner for the Phase 4 ESP32-C3 MQTT Node Simulator."""

from __future__ import annotations

import logging
import pathlib
import signal
import sys
import time

_REPO_ROOT = str(pathlib.Path(__file__).resolve().parents[2])
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)

from simulator import Esp32MqttSimulator, SimulatorConfig


def main() -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [mqtt-node-sim] %(message)s",
    )
    config = SimulatorConfig.from_env()
    sim = Esp32MqttSimulator(config)
    stop = False

    def _handle_signal(signum: int, _frame: object) -> None:
        nonlocal stop
        stop = True

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    sim.start()
    last_tel = 0.0
    last_hb = 0.0
    try:
        while not stop:
            now = time.monotonic()
            if now - last_tel >= config.telemetry_interval_s:
                sim.publish_telemetry()
                last_tel = now
            if now - last_hb >= config.heartbeat_interval_s:
                sim.publish_heartbeat()
                last_hb = now
            time.sleep(0.5)
    finally:
        sim.stop()
    return 0


if __name__ == "__main__":
    sys.exit(main())
