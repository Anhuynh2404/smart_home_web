"""Python JSON Schema contract tests verifying contracts/schemas/*.json (TC-031, TC-053)."""

from __future__ import annotations

import json
import pathlib
import pytest

from gateway.cloud_bridge.validation import assert_no_biometric_keys

jsonschema = pytest.importorskip("jsonschema")
from jsonschema import Draft202012Validator  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCHEMAS_DIR = ROOT / "contracts" / "schemas"
FIXTURES_DIR = ROOT / "contracts" / "fixtures"

SCHEMA_FILES = {
    "users": "users.schema.json",
    "homes": "homes.schema.json",
    "members": "members.schema.json",
    "system": "system.schema.json",
    "sensors": "sensors.schema.json",
    "devices": "devices.schema.json",
    "commands": "commands.schema.json",
    "faceUsers": "faceUsers.schema.json",
    "faceRequests": "faceRequests.schema.json",
    "accessEvents": "accessEvents.schema.json",
    "automation": "automation.schema.json",
    "telemetryHistory": "telemetryHistory.schema.json",
    "notifications": "notifications.schema.json",
    "auditLogs": "auditLogs.schema.json",
    "systemEvents": "systemEvents.schema.json",
    "doorActuator": "doorActuator.blocked.schema.json",
}


def _load_json(path: pathlib.Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.mark.parametrize("name,filename", list(SCHEMA_FILES.items()))
def test_valid_fixtures_conform_and_have_no_biometric_keys(name: str, filename: str) -> None:
    schema = _load_json(SCHEMAS_DIR / filename)
    valid_fixtures = _load_json(FIXTURES_DIR / "valid.fixtures.json")
    assert name in valid_fixtures
    validator = Draft202012Validator(schema)
    errors = list(validator.iter_errors(valid_fixtures[name]))
    assert errors == [], f"Schema validation failed for {name}: {errors}"
    assert_no_biometric_keys(valid_fixtures[name])


def test_invalid_fixtures_are_rejected() -> None:
    invalid_fixtures = _load_json(FIXTURES_DIR / "invalid.fixtures.json")
    for case_name, entry in invalid_fixtures.items():
        schema_key = entry["schema"]
        schema = _load_json(SCHEMAS_DIR / SCHEMA_FILES[schema_key])
        validator = Draft202012Validator(schema)
        errors = list(validator.iter_errors(entry["payload"]))
        assert errors, f"Expected invalid fixture '{case_name}' to fail schema '{schema_key}'"
