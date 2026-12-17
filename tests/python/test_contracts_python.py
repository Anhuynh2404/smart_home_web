"""Python JSON Schema contract tests verifying contracts/schemas/*.json (TC-031, TC-053)."""

from __future__ import annotations

import importlib
import json
import pathlib
import unittest
from typing import Any

from gateway.cloud_bridge.validation import assert_no_biometric_keys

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


def _load_json(path: pathlib.Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def _get_validator_cls() -> Any:
    try:
        mod = importlib.import_module("jsonschema")
        return getattr(mod, "Draft202012Validator")
    except ModuleNotFoundError as exc:
        raise unittest.SkipTest("jsonschema package not installed in active interpreter") from exc


class TestPythonSchemaContracts(unittest.TestCase):
    def test_valid_fixtures_conform_and_have_no_biometric_keys(self) -> None:
        validator_cls = _get_validator_cls()
        valid_fixtures = _load_json(FIXTURES_DIR / "valid.fixtures.json")
        for name, filename in SCHEMA_FILES.items():
            with self.subTest(schema=name):
                schema = _load_json(SCHEMAS_DIR / filename)
                self.assertIn(name, valid_fixtures)
                validator = validator_cls(schema)
                errors = list(validator.iter_errors(valid_fixtures[name]))
                self.assertEqual(errors, [], f"Schema validation failed for {name}: {errors}")
                assert_no_biometric_keys(valid_fixtures[name])

    def test_invalid_fixtures_are_rejected(self) -> None:
        validator_cls = _get_validator_cls()
        invalid_fixtures = _load_json(FIXTURES_DIR / "invalid.fixtures.json")
        for case_name, entry in invalid_fixtures.items():
            with self.subTest(case=case_name):
                schema_key = entry["schema"]
                schema = _load_json(SCHEMAS_DIR / SCHEMA_FILES[schema_key])
                validator = validator_cls(schema)
                errors = list(validator.iter_errors(entry["payload"]))
                self.assertTrue(
                    bool(errors),
                    f"Expected invalid fixture '{case_name}' to fail schema '{schema_key}'",
                )


if __name__ == "__main__":
    unittest.main()
