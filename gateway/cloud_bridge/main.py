"""CLI entrypoint for Phase 4 Emulator-Only Python Cloud Bridge."""

from __future__ import annotations

import logging
import signal
import sys

from .bridge import CloudBridgeService
from .config import BridgeConfig


def main() -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )
    config = BridgeConfig.from_env()
    service = CloudBridgeService(config)

    def _handle_signal(signum: int, _frame: object) -> None:
        logging.getLogger("smart_home.cloud_bridge").info("Received signal %s; shutting down.", signum)
        service.stop()

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)
    service.run_forever()
    return 0


if __name__ == "__main__":
    sys.exit(main())
