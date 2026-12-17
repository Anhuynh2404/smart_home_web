"""Payload validation, biometric privacy denylist, and contract enforcement (SEC-006, SEC-007)."""

from __future__ import annotations

import json
import math
import re
from typing import Any

MAX_MQTT_PAYLOAD_BYTES = 512
SCHEMA_VERSION = 1

FORBIDDEN_BIOMETRIC_KEYS = frozenset(
    {"image", "photo", "embedding", "vector", "template", "facedata"}
)
SENSITIVE_LOG_KEYS = frozenset(
    {
        "customtoken",
        "idtoken",
        "refreshtoken",
        "refreshsecret",
        "provisioningcode",
        "password",
        "mqtt_password",
        "authorization",
    }
)

ULID_RE = re.compile(r"^[0-9A-HJKMNP-TV-Z]{26}$")
SLUG_RE = re.compile(r"^[a-z0-9-]{3,40}$")

ALLOWED_CONTROLLABLE_TYPES = frozenset({"LAMP", "FAN"})
ALLOWED_POWERS = frozenset({"ON", "OFF"})
ALLOWED_ACK_RESULTS = frozenset({"OK", "REJECTED", "FAILED", "DUPLICATE"})
ALLOWED_ACK_ERROR_CODES = frozenset(
    {"DEVICE_BUSY", "INVALID_PARAMS", "HW_FAULT", "UNSUPPORTED", "EXPIRED_AT_NODE"}
)
ALLOWED_MOTION_STATES = frozenset({"MOTION", "CLEAR"})
ALLOWED_QUALITY = frozenset({"VALID", "INVALID"})

DHT22_TEMP_MIN = -40.0
DHT22_TEMP_MAX = 80.0
DHT22_HUM_MIN = 0.0
DHT22_HUM_MAX = 100.0


class ContractViolationError(ValueError):
    """Raised when an inbound or outbound payload violates contract or security rules."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def assert_no_biometric_keys(value: Any, path: str = "$") -> None:
    """Recursively reject any forbidden biometric key (SEC-006, SYS-NFR-004)."""
    if isinstance(value, dict):
        for key, child in value.items():
            if isinstance(key, str) and key.lower() in FORBIDDEN_BIOMETRIC_KEYS:
                raise ContractViolationError(
                    "BIOMETRIC_DATA_FORBIDDEN",
                    f"Forbidden biometric key '{key}' detected at {path}.{key}",
                )
            assert_no_biometric_keys(child, f"{path}.{key}")
    elif isinstance(value, list):
        for idx, item in enumerate(value):
            assert_no_biometric_keys(item, f"{path}[{idx}]")


def redact_secrets(value: Any) -> Any:
    """Return a copy with token/secret fields redacted for safe logging (ADR-010)."""
    if isinstance(value, dict):
        return {
            k: ("[REDACTED]" if isinstance(k, str) and k.lower() in SENSITIVE_LOG_KEYS else redact_secrets(v))
            for k, v in value.items()
        }
    if isinstance(value, list):
        return [redact_secrets(v) for v in value]
    return value


def parse_mqtt_json(raw: bytes | str) -> dict[str, Any]:
    """Decode UTF-8 JSON <= 512 bytes, enforce schemaVersion=1 and zero biometric keys."""
    raw_bytes = raw.encode("utf-8") if isinstance(raw, str) else raw
    if len(raw_bytes) > MAX_MQTT_PAYLOAD_BYTES:
        raise ContractViolationError(
            "PAYLOAD_TOO_LARGE",
            f"MQTT payload size {len(raw_bytes)} exceeds limit {MAX_MQTT_PAYLOAD_BYTES} bytes.",
        )
    try:
        parsed = json.loads(raw_bytes.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ContractViolationError("INVALID_JSON", f"Malformed MQTT JSON payload: {exc}") from exc

    if not isinstance(parsed, dict):
        raise ContractViolationError("INVALID_JSON", "MQTT payload must be a JSON object.")

    assert_no_biometric_keys(parsed)

    if parsed.get("schemaVersion") != SCHEMA_VERSION or isinstance(parsed.get("schemaVersion"), bool):
        raise ContractViolationError(
            "INVALID_SCHEMA_VERSION",
            f"Expected schemaVersion={SCHEMA_VERSION}, got {parsed.get('schemaVersion')!r}.",
        )
    return parsed


def assert_allowed_keys(payload: dict[str, Any], allowed: frozenset[str], label: str) -> None:
    extra = set(payload.keys()) - allowed
    if extra:
        raise ContractViolationError(
            "UNEXPECTED_PROPERTY",
            f"Unexpected field(s) {sorted(extra)} in {label} payload.",
        )


def is_door_device_id(device_id: str) -> bool:
    lowered = device_id.strip().lower()
    return lowered == "door-01" or "door" in lowered


def assert_controllable_command_target(
    device_id: str,
    device_doc: dict[str, Any] | None,
    action: Any,
    power: Any,
) -> None:
    """Enforce MVP LAMP/FAN only and zero remote door unlock (SYS-FR-017, SEC-007)."""
    if not isinstance(device_id, str) or not SLUG_RE.match(device_id):
        raise ContractViolationError("INVALID_PARAMS", f"Invalid deviceId '{device_id}'.")
    if is_door_device_id(device_id):
        raise ContractViolationError(
            "ACTION_FORBIDDEN_MVP", "Remote door unlock is strictly forbidden in MVP."
        )
    if action != "SET_POWER" or power not in ALLOWED_POWERS:
        raise ContractViolationError(
            "ACTION_NOT_SUPPORTED", f"Unsupported action={action!r} or power={power!r}."
        )
    if device_doc is None:
        raise ContractViolationError("NOT_FOUND", f"Device '{device_id}' not found in registry.")
    if device_doc.get("type") == "DOOR_LOCK" or device_doc.get("controllable") is not True:
        raise ContractViolationError(
            "ACTION_FORBIDDEN_MVP", f"Device '{device_id}' is not remotely controllable."
        )
    if device_doc.get("type") not in ALLOWED_CONTROLLABLE_TYPES:
        raise ContractViolationError(
            "ACTION_NOT_SUPPORTED",
            f"Device type '{device_doc.get('type')}' is not supported in Phase 4 MVP.",
        )


def _is_finite_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(val)


def validate_telemetry_payload(payload: dict[str, Any]) -> dict[str, Any]:
    allowed = frozenset(
        {"schemaVersion", "seq", "uptimeMs", "ts", "temperatureC", "humidityPct", "quality"}
    )
    assert_allowed_keys(payload, allowed, "telemetry")
    quality = payload.get("quality")
    if quality not in ALLOWED_QUALITY:
        raise ContractViolationError("INVALID_TELEMETRY", f"Invalid quality '{quality}'.")
    seq = payload.get("seq")
    uptime_ms = payload.get("uptimeMs")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 0:
        raise ContractViolationError("INVALID_TELEMETRY", "seq must be a non-negative integer.")
    if not isinstance(uptime_ms, int) or isinstance(uptime_ms, bool) or uptime_ms < 0:
        raise ContractViolationError("INVALID_TELEMETRY", "uptimeMs must be a non-negative integer.")
    ts = payload.get("ts")
    if ts is not None and (not isinstance(ts, int) or isinstance(ts, bool) or ts < 0):
        raise ContractViolationError("INVALID_TELEMETRY", "Optional ts must be epoch ms integer.")

    temp = payload.get("temperatureC")
    hum = payload.get("humidityPct")

    temp_valid = (
        quality == "VALID"
        and _is_finite_number(temp)
        and DHT22_TEMP_MIN <= float(temp) <= DHT22_TEMP_MAX
    )
    hum_valid = (
        quality == "VALID"
        and _is_finite_number(hum)
        and DHT22_HUM_MIN <= float(hum) <= DHT22_HUM_MAX
    )

    return {
        "seq": seq,
        "uptimeMs": uptime_ms,
        "ts": ts,
        "temperature": {
            "value": float(temp) if temp_valid else None,
            "quality": "VALID" if temp_valid else "INVALID",
        },
        "humidity": {
            "value": float(hum) if hum_valid else None,
            "quality": "VALID" if hum_valid else "INVALID",
        },
    }


def validate_motion_payload(payload: dict[str, Any]) -> dict[str, Any]:
    allowed = frozenset({"schemaVersion", "seq", "uptimeMs", "ts", "state"})
    assert_allowed_keys(payload, allowed, "motion")
    state = payload.get("state")
    if state not in ALLOWED_MOTION_STATES:
        raise ContractViolationError("INVALID_MOTION", f"Invalid motion state '{state}'.")
    seq = payload.get("seq")
    uptime_ms = payload.get("uptimeMs")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 0:
        raise ContractViolationError("INVALID_MOTION", "seq must be a non-negative integer.")
    if not isinstance(uptime_ms, int) or isinstance(uptime_ms, bool) or uptime_ms < 0:
        raise ContractViolationError("INVALID_MOTION", "uptimeMs must be a non-negative integer.")
    return {
        "seq": seq,
        "uptimeMs": uptime_ms,
        "ts": payload.get("ts"),
        "state": state,
    }


def validate_ack_payload(payload: dict[str, Any]) -> dict[str, Any]:
    allowed = frozenset(
        {"schemaVersion", "commandId", "deviceId", "result", "errorCode", "state", "seq", "uptimeMs", "ts"}
    )
    assert_allowed_keys(payload, allowed, "ack")
    command_id = payload.get("commandId")
    device_id = payload.get("deviceId")
    result = payload.get("result")
    error_code = payload.get("errorCode")
    state = payload.get("state")

    if not isinstance(command_id, str) or not ULID_RE.match(command_id):
        raise ContractViolationError("INVALID_ACK", f"Invalid commandId '{command_id}'.")
    if not isinstance(device_id, str) or not SLUG_RE.match(device_id) or is_door_device_id(device_id):
        raise ContractViolationError("INVALID_ACK", f"Invalid or forbidden deviceId '{device_id}'.")
    if result not in ALLOWED_ACK_RESULTS:
        raise ContractViolationError("INVALID_ACK", f"Invalid ack result '{result}'.")
    if error_code is not None and error_code not in ALLOWED_ACK_ERROR_CODES:
        raise ContractViolationError("INVALID_ACK", f"Invalid ack errorCode '{error_code}'.")
    if state is not None:
        if not isinstance(state, dict) or set(state.keys()) - {"power"}:
            raise ContractViolationError("INVALID_ACK", "ack.state must contain only 'power'.")
        if "power" in state and state["power"] not in ALLOWED_POWERS:
            raise ContractViolationError("INVALID_ACK", f"Invalid ack.state.power '{state['power']}'.")

    return {
        "commandId": command_id,
        "deviceId": device_id,
        "result": result,
        "errorCode": error_code,
        "state": state,
        "seq": payload.get("seq"),
        "uptimeMs": payload.get("uptimeMs"),
        "ts": payload.get("ts"),
    }


def validate_node_state_payload(payload: dict[str, Any]) -> dict[str, Any]:
    allowed = frozenset({"schemaVersion", "seq", "uptimeMs", "ts", "devices", "lastCommandId"})
    assert_allowed_keys(payload, allowed, "state")
    devices = payload.get("devices")
    if not isinstance(devices, dict):
        raise ContractViolationError("INVALID_STATE", "state.devices must be an object.")
    cleaned_devices: dict[str, dict[str, str]] = {}
    for dev_id, dev_state in devices.items():
        if not isinstance(dev_id, str) or not SLUG_RE.match(dev_id) or is_door_device_id(dev_id):
            raise ContractViolationError("INVALID_STATE", f"Invalid deviceId '{dev_id}' in state.")
        if not isinstance(dev_state, dict) or set(dev_state.keys()) != {"power"}:
            raise ContractViolationError("INVALID_STATE", f"Invalid state entry for '{dev_id}'.")
        if dev_state["power"] not in ALLOWED_POWERS:
            raise ContractViolationError("INVALID_STATE", f"Invalid power for '{dev_id}'.")
        cleaned_devices[dev_id] = {"power": dev_state["power"]}
    return {
        "seq": payload.get("seq"),
        "uptimeMs": payload.get("uptimeMs"),
        "ts": payload.get("ts"),
        "devices": cleaned_devices,
        "lastCommandId": payload.get("lastCommandId"),
    }


def validate_node_status_payload(payload: dict[str, Any]) -> dict[str, Any]:
    allowed = frozenset({"schemaVersion", "online", "fwVersion", "rssiDbm", "ts"})
    assert_allowed_keys(payload, allowed, "status")
    online = payload.get("online")
    if not isinstance(online, bool):
        raise ContractViolationError("INVALID_STATUS", "status.online must be boolean.")
    rssi = payload.get("rssiDbm")
    if rssi is not None and (not _is_finite_number(rssi) or not (-120 <= float(rssi) <= 0)):
        raise ContractViolationError("INVALID_STATUS", "status.rssiDbm out of range [-120, 0].")
    return {
        "online": online,
        "fwVersion": payload.get("fwVersion"),
        "rssiDbm": int(rssi) if rssi is not None else None,
        "ts": payload.get("ts"),
    }


def validate_heartbeat_payload(payload: dict[str, Any]) -> dict[str, Any]:
    allowed = frozenset({"schemaVersion", "seq", "uptimeMs", "rssiDbm", "ts"})
    assert_allowed_keys(payload, allowed, "heartbeat")
    seq = payload.get("seq")
    uptime_ms = payload.get("uptimeMs")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 0:
        raise ContractViolationError("INVALID_HEARTBEAT", "heartbeat.seq must be int >= 0.")
    if not isinstance(uptime_ms, int) or isinstance(uptime_ms, bool) or uptime_ms < 0:
        raise ContractViolationError("INVALID_HEARTBEAT", "heartbeat.uptimeMs must be int >= 0.")
    rssi = payload.get("rssiDbm")
    if rssi is not None and (not _is_finite_number(rssi) or not (-120 <= float(rssi) <= 0)):
        raise ContractViolationError("INVALID_HEARTBEAT", "heartbeat.rssiDbm out of range.")
    return {
        "seq": seq,
        "uptimeMs": uptime_ms,
        "rssiDbm": int(rssi) if rssi is not None else None,
        "ts": payload.get("ts"),
    }
