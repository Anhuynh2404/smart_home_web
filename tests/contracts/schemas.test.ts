import { describe, expect, it } from 'vitest';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';

import usersSchema from '@contracts/schemas/users.schema.json';
import homesSchema from '@contracts/schemas/homes.schema.json';
import membersSchema from '@contracts/schemas/members.schema.json';
import systemSchema from '@contracts/schemas/system.schema.json';
import sensorsSchema from '@contracts/schemas/sensors.schema.json';
import devicesSchema from '@contracts/schemas/devices.schema.json';
import commandsSchema from '@contracts/schemas/commands.schema.json';
import faceUsersSchema from '@contracts/schemas/faceUsers.schema.json';
import faceRequestsSchema from '@contracts/schemas/faceRequests.schema.json';
import accessEventsSchema from '@contracts/schemas/accessEvents.schema.json';
import automationSchema from '@contracts/schemas/automation.schema.json';
import telemetryHistorySchema from '@contracts/schemas/telemetryHistory.schema.json';
import notificationsSchema from '@contracts/schemas/notifications.schema.json';
import auditLogsSchema from '@contracts/schemas/auditLogs.schema.json';
import systemEventsSchema from '@contracts/schemas/systemEvents.schema.json';
import doorActuatorSchema from '@contracts/schemas/doorActuator.blocked.schema.json';

import validFixtures from '@contracts/fixtures/valid.fixtures.json';
import invalidFixtures from '@contracts/fixtures/invalid.fixtures.json';

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

const SCHEMAS: Record<string, object> = {
  users: usersSchema,
  homes: homesSchema,
  members: membersSchema,
  system: systemSchema,
  sensors: sensorsSchema,
  devices: devicesSchema,
  commands: commandsSchema,
  faceUsers: faceUsersSchema,
  faceRequests: faceRequestsSchema,
  accessEvents: accessEventsSchema,
  automation: automationSchema,
  telemetryHistory: telemetryHistorySchema,
  notifications: notificationsSchema,
  auditLogs: auditLogsSchema,
  systemEvents: systemEventsSchema,
  doorActuator: doorActuatorSchema,
};

const FORBIDDEN_BIOMETRIC_KEYS = new Set([
  'image',
  'photo',
  'embedding',
  'vector',
  'template',
  'faceData',
]);

function containsForbiddenKey(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_BIOMETRIC_KEYS.has(k)) return true;
    if (containsForbiddenKey(v)) return true;
  }
  return false;
}

describe('Shared JSON Schema Contract Tests (TC-P1-CONTRACT-01 / TC-031 / TC-053)', () => {
  for (const [name, schema] of Object.entries(SCHEMAS)) {
    it(`validates valid fixture for ${name} and contains zero biometric keys`, () => {
      const validate = ajv.compile(schema);
      const fixture = (validFixtures as Record<string, unknown>)[name];
      expect(fixture).toBeDefined();
      const ok = validate(fixture);
      expect(ok, JSON.stringify(validate.errors)).toBe(true);
      expect(containsForbiddenKey(fixture)).toBe(false);
    });
  }

  for (const [caseName, entry] of Object.entries(invalidFixtures)) {
    it(`rejects invalid fixture: ${caseName}`, () => {
      const schema = SCHEMAS[entry.schema];
      expect(schema).toBeDefined();
      const validate = ajv.compile(schema!);
      expect(validate(entry.payload)).toBe(false);
    });
  }
});
