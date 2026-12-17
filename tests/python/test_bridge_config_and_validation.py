"""Unit tests for Phase 4 Cloud Bridge config guards, payload validation, and biometric privacy."""

from __future__ import annotations

import json
import pytest

from gateway.cloud_bridge.config import BridgeConfig, EmulatorGuardError
from gateway.cloud_bridge.validation import (
    ContractViolationError,
    assert_controllable_command_target,
    assert_no_biometric_keys,
    parse_mqtt_json,
    redact_secrets,
    validate_telemetry_payload,
)


def test_config_enforces_loopback_and_emulator_project_only() -> None:
    cfg = BridgeConfig()
    assert cfg.project_id == "demo-smart-home-iot"
    assert cfg.mqtt_host == "127.0.0.1"

    with pytest.raises(EmulatorGuardError):
        BridgeConfig(project_id="prod-smart-home")

    with pytest.raises(EmulatorGuardError):
        BridgeConfig(mqtt_host="192.168.1.50")

    with pytest.raises(EmulatorGuardError):
        BridgeConfig(mqtt_host="0.0.0.0")

    with pytest.raises(EmulatorGuardError):
        BridgeConfig(rtdb_emulator_url="https://demo-smart-home-iot.firebaseio.com")

    with pytest.raises(EmulatorGuardError):
        BridgeConfig(auth_emulator_url="http://10.0.0.5:9099")


def test_parse_mqtt_json_enforces_size_schema_and_biometric_denylist() -> None:
    valid = json.dumps({"schemaVersion": 1, "online": True}).encode("utf-8")
    assert parse_mqtt_json(valid)["online"] is True

    # > 512 bytes rejected
    oversized = json.dumps({"schemaVersion": 1, "pad": "x" * 600}).encode("utf-8")
    with pytest.raises(ContractViolationError) as exc_size:
        parse_mqtt_json(oversized)
    assert exc_size.value.code == "PAYLOAD_TOO_LARGE"

    # Wrong schemaVersion rejected
    wrong_ver = json.dumps({"schemaVersion": 2, "online": True}).encode("utf-8")
    with pytest.raises(ContractViolationError) as exc_ver:
        parse_mqtt_json(wrong_ver)
    assert exc_ver.value.code == "INVALID_SCHEMA_VERSION"

    # Forbidden biometric keys rejected recursively (SEC-006, TC-031)
    for key in ("image", "photo", "embedding", "vector", "template", "faceData"):
        payload = json.dumps({"schemaVersion": 1, "nested": {key: "forbidden"}}).encode("utf-8")
        with pytest.raises(ContractViolationError) as exc_bio:
            parse_mqtt_json(payload)
        assert exc_bio.value.code == "BIOMETRIC_DATA_FORBIDDEN"


def test_assert_controllable_target_blocks_door_and_unsupported_devices() -> None:
    lamp_doc = {"deviceId": "lamp-01", "type": "LAMP", "controllable": True}
    assert_controllable_command_target("lamp-01", lamp_doc, "SET_POWER", "ON")

    # Remote door unlock strictly forbidden (SYS-FR-017, SEC-007, TC-032)
    door_doc = {"deviceId": "door-01", "type": "DOOR_LOCK", "controllable": False}
    with pytest.raises(ContractViolationError) as exc_door:
        assert_controllable_command_target("door-01", door_doc, "SET_POWER", "ON")
    assert exc_door.value.code == "ACTION_FORBIDDEN_MVP"

    # Unsupported device type (e.g. ac) rejected per PHASE_4_PLAN §1
    ac_doc = {"deviceId": "ac-01", "type": "AC", "controllable": True}
    with pytest.raises(ContractViolationError) as exc_ac:
        assert_controllable_command_target("ac-01", ac_doc, "SET_POWER", "ON")
    assert exc_ac.value.code == "ACTION_NOT_SUPPORTED"


def test_telemetry_validation_flags_out_of_range_as_invalid() -> None:
    valid = validate_telemetry_payload(
        {
            "schemaVersion": 1,
            "seq": 1,
            "uptimeMs": 1000,
            "temperatureC": 27.5,
            "humidityPct": 60.0,
            "quality": "VALID",
        }
    )
    assert valid["temperature"] == {"value": 27.5, "quality": "VALID"}
    assert valid["humidity"] == {"value": 60.0, "quality": "VALID"}

    out_of_range = validate_telemetry_payload(
        {
            "schemaVersion": 1,
            "seq": 2,
            "uptimeMs": 2000,
            "temperatureC": 150.0,
            "humidityPct": 120.0,
            "quality": "VALID",
        }
    )
    assert out_of_range["temperature"] == {"value": None, "quality": "INVALID"}
    assert out_of_range["humidity"] == {"value": None, "quality": "INVALID"}


def test_redact_secrets_masks_tokens_and_codes() -> None:
    safe = redact_secrets(
        {
            "gatewayId": "gw-pi3b-sim-01",
            "customToken": "secret-jwt",
            "refreshSecret": "secret-refresh",
            "provisioningCode": "secret-code",
        }
    )
    assert safe["gatewayId"] == "gw-pi3b-sim-01"
    assert safe["customToken"] == "[REDACTED]"
    assert safe["refreshSecret"] == "[REDACTED]"
    assert safe["provisioningCode"] == "[REDACTED]"
    assert_no_biometric_keys(safe)
