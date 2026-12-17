"""Configuration and strict local-emulator loopback guards (ADR-002, ADR-007, ADR-019)."""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from urllib.parse import urlparse

SLUG_RE = re.compile(r"^[a-z0-9-]{3,40}$")
ALLOWED_PROJECT_ID = "demo-smart-home-iot"
LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost"})


class EmulatorGuardError(ValueError):
    """Raised when configuration violates local-emulator-only or loopback isolation."""


def assert_loopback_host(host: str, label: str) -> str:
    cleaned = host.strip()
    if cleaned not in LOOPBACK_HOSTS:
        raise EmulatorGuardError(
            f"[BRIDGE GUARD] {label} must be loopback (127.0.0.1 or localhost), got '{host}'."
        )
    return cleaned


def assert_loopback_url(url: str, label: str) -> str:
    parsed = urlparse(url.strip())
    if parsed.scheme != "http":
        raise EmulatorGuardError(
            f"[BRIDGE GUARD] {label} must use local http:// emulator endpoint, got '{url}'."
        )
    if parsed.hostname not in LOOPBACK_HOSTS:
        raise EmulatorGuardError(
            f"[BRIDGE GUARD] {label} hostname must be loopback, got '{parsed.hostname}'."
        )
    if parsed.port is None:
        raise EmulatorGuardError(f"[BRIDGE GUARD] {label} must specify explicit emulator port.")
    return url.rstrip("/")


@dataclass(frozen=True)
class BridgeConfig:
    """Validated Phase 4 simulator-only configuration for the Python Cloud Bridge."""

    project_id: str = ALLOWED_PROJECT_ID
    home_id: str = "home-demo-01"
    gateway_id: str = "gw-pi3b-sim-01"
    region: str = "us-central1"
    version: str = "0.5.0-sim"

    # Firebase Local Emulator endpoints (loopback only)
    auth_emulator_url: str = "http://127.0.0.1:9099"
    rtdb_emulator_url: str = "http://127.0.0.1:9000"
    functions_emulator_url: str = "http://127.0.0.1:5001"
    firebase_web_api_key: str = "demo-emulator-api-key"

    # Local Mosquitto broker (loopback only in simulation mode)
    mqtt_host: str = "127.0.0.1"
    mqtt_port: int = 1883
    mqtt_username: str = "gw"
    mqtt_password: str = ""
    mqtt_keepalive_s: int = 30

    # Timing & bounds (ADR-016, ADR-017, MQTT_PROTOCOL.md)
    command_ttl_ms: int = 15000
    ack_deadline_ms: int = 10000
    gateway_heartbeat_interval_s: float = 15.0
    node_heartbeat_interval_s: float = 10.0
    node_offline_timeout_s: float = 30.0
    clock_skew_threshold_ms: int = 5000
    raw_history_min_interval_ms: int = 60000
    command_poll_interval_s: float = 0.25

    # Local SQLite persistence
    sqlite_path: str = "gateway_bridge_state.sqlite3"
    max_event_queue: int = 10000
    processed_command_ttl_s: int = 86400

    # Auth bootstrap (never logged or persisted in repo)
    provisioning_code: str = ""
    refresh_secret: str = ""

    def __post_init__(self) -> None:
        if self.project_id != ALLOWED_PROJECT_ID:
            raise EmulatorGuardError(
                f"[BRIDGE GUARD] Only '{ALLOWED_PROJECT_ID}' is allowed in Phase 4, got '{self.project_id}'."
            )
        if not SLUG_RE.match(self.home_id):
            raise EmulatorGuardError(f"[BRIDGE GUARD] Invalid home_id '{self.home_id}'.")
        if not SLUG_RE.match(self.gateway_id):
            raise EmulatorGuardError(f"[BRIDGE GUARD] Invalid gateway_id '{self.gateway_id}'.")

        assert_loopback_url(self.auth_emulator_url, "auth_emulator_url")
        assert_loopback_url(self.rtdb_emulator_url, "rtdb_emulator_url")
        assert_loopback_url(self.functions_emulator_url, "functions_emulator_url")
        assert_loopback_host(self.mqtt_host, "mqtt_host")

        if not (1 <= self.mqtt_port <= 65535):
            raise EmulatorGuardError(f"[BRIDGE GUARD] Invalid mqtt_port '{self.mqtt_port}'.")
        if not (3000 <= self.command_ttl_ms <= 60000):
            raise EmulatorGuardError("command_ttl_ms must be between 3000 and 60000.")
        if not (3000 <= self.ack_deadline_ms <= self.command_ttl_ms):
            raise EmulatorGuardError("ack_deadline_ms must be between 3000 and command_ttl_ms.")
        if self.max_event_queue < 1 or self.max_event_queue > 100000:
            raise EmulatorGuardError("max_event_queue must be between 1 and 100000.")

    @property
    def rtdb_namespace(self) -> str:
        return f"{self.project_id}-default-rtdb"

    @property
    def functions_base_url(self) -> str:
        return f"{self.functions_emulator_url.rstrip('/')}/{self.project_id}/{self.region}"

    @classmethod
    def from_env(cls) -> "BridgeConfig":
        return cls(
            project_id=os.environ.get("FIREBASE_PROJECT_ID", ALLOWED_PROJECT_ID),
            home_id=os.environ.get("SMARTHOME_HOME_ID", "home-demo-01"),
            gateway_id=os.environ.get("SMARTHOME_GATEWAY_ID", "gw-pi3b-sim-01"),
            auth_emulator_url=os.environ.get(
                "FIREBASE_AUTH_EMULATOR_URL",
                f"http://{os.environ.get('FIREBASE_AUTH_EMULATOR_HOST', '127.0.0.1:9099')}",
            ),
            rtdb_emulator_url=os.environ.get(
                "FIREBASE_DATABASE_EMULATOR_URL",
                f"http://{os.environ.get('FIREBASE_DATABASE_EMULATOR_HOST', '127.0.0.1:9000')}",
            ),
            functions_emulator_url=os.environ.get(
                "FIREBASE_FUNCTIONS_EMULATOR_URL", "http://127.0.0.1:5001"
            ),
            mqtt_host=os.environ.get("MQTT_BROKER_HOST", "127.0.0.1"),
            mqtt_port=int(os.environ.get("MQTT_BROKER_PORT", "1883")),
            mqtt_username=os.environ.get("MQTT_USERNAME", "gw"),
            mqtt_password=os.environ.get("MQTT_PASSWORD", ""),
            sqlite_path=os.environ.get("BRIDGE_SQLITE_PATH", "gateway_bridge_state.sqlite3"),
            provisioning_code=os.environ.get("GATEWAY_PROVISIONING_CODE", ""),
            refresh_secret=os.environ.get("GATEWAY_REFRESH_SECRET", ""),
        )
