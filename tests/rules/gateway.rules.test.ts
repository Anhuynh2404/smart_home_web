/**
 * Phase 4 RTDB Security Rules Tests — Least-Privilege Gateway Principal (ADR-010, SEC-009, TC-019, TC-038).
 * Kept separate from Phase 3 `tests/rules/database.rules.test.ts` to preserve Phase 3 regression intact.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { get, ref, set, update } from 'firebase/database';

const PROJECT_ID = 'demo-smart-home-iot';
const DB_URL = 'http://127.0.0.1:9000?ns=demo-smart-home-iot-default-rtdb';

let testEnv: RulesTestEnvironment;

async function seedGatewayRulesFixture(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.database(DB_URL);
    const now = Date.now();
    await set(ref(db, '/'), {
      users: {
        'u-admin-01': {
          uid: 'u-admin-01',
          displayName: 'Admin',
          email: 'admin@smarthome.test',
          locale: 'vi',
          theme: 'system',
          homeId: 'home-demo-01',
          createdAt: now,
          schemaVersion: 1,
        },
      },
      homes: {
        'home-demo-01': {
          gatewayRegistry: {
            'gw-active-01': {
              gatewayId: 'gw-active-01',
              homeId: 'home-demo-01',
              status: 'ACTIVE',
              tokenVersion: 2,
              schemaVersion: 1,
            },
            'gw-revoked-01': {
              gatewayId: 'gw-revoked-01',
              homeId: 'home-demo-01',
              status: 'REVOKED',
              tokenVersion: 3,
              schemaVersion: 1,
            },
          },
          gatewayProvisioningCodes: {
            hash01: { codeHash: 'hash01', used: false, schemaVersion: 1 },
          },
          members: {
            'u-admin-01': { uid: 'u-admin-01', role: 'ADMIN', status: 'ACTIVE', schemaVersion: 1 },
          },
          auditLogs: {
            'a-01': { auditId: 'a-01', ts: now, action: 'SEED', outcome: 'SUCCESS', schemaVersion: 1 },
          },
          devices: {
            'lamp-01': {
              deviceId: 'lamp-01',
              type: 'LAMP',
              connection: 'ONLINE',
              desiredState: { power: 'ON', version: 2 },
              reportedState: { power: 'OFF', feedbackMode: 'OPEN_LOOP' },
              lastSeen: now,
              updatedAt: now,
              schemaVersion: 1,
            },
          },
          sensors: {
            'sensor-temp-01': {
              sensorId: 'sensor-temp-01',
              nodeId: 'node-esp32c3-01',
              kind: 'TEMPERATURE',
              model: 'DHT22',
              reading: { value: 27.0, quality: 'VALID', measuredAt: now },
              lastSeen: now,
              updatedAt: now,
              schemaVersion: 1,
            },
          },
          commands: {
            'cmd-pending-01': {
              commandId: 'cmd-pending-01',
              deviceId: 'lamp-01',
              status: 'PENDING',
              issuedBy: 'u-admin-01',
              schemaVersion: 1,
            },
            'cmd-sent-01': {
              commandId: 'cmd-sent-01',
              deviceId: 'lamp-01',
              status: 'SENT',
              issuedBy: 'u-admin-01',
              schemaVersion: 1,
            },
            'cmd-success-01': {
              commandId: 'cmd-success-01',
              deviceId: 'lamp-01',
              status: 'SUCCESS',
              issuedBy: 'u-admin-01',
              schemaVersion: 1,
            },
          },
        },
        'home-other-02': {
          devices: {
            'lamp-99': { deviceId: 'lamp-99', type: 'LAMP', connection: 'ONLINE', schemaVersion: 1 },
          },
        },
      },
    });
  });
}

describe('Phase 4 Least-Privilege Gateway RTDB Rules (ADR-010, SEC-009, TC-019, TC-038)', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'database.rules.json'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      database: { host: '127.0.0.1', port: 9000, rules },
    });
  });

  beforeEach(async () => {
    await seedGatewayRulesFixture();
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  it('allows ACTIVE gateway with matching tokenVersion to write GWOP paths only', async () => {
    const gwDb = testEnv
      .authenticatedContext('gw-active-01', {
        isGateway: true,
        homeId: 'home-demo-01',
        gatewayId: 'gw-active-01',
        tokenVersion: 2,
      })
      .database(DB_URL);

    // Allowed GWOP writes
    await assertSucceeds(
      update(ref(gwDb, 'homes/home-demo-01/sensors/sensor-temp-01'), {
        reading: { value: 28.1, quality: 'VALID', measuredAt: Date.now() },
        lastSeen: Date.now(),
        updatedAt: Date.now(),
      })
    );
    await assertSucceeds(
      set(ref(gwDb, 'homes/home-demo-01/commands/cmd-pending-01/status'), 'SENT')
    );
    await assertSucceeds(
      set(ref(gwDb, 'homes/home-demo-01/commands/cmd-sent-01/status'), 'SUCCESS')
    );

    // Denied: members, auditLogs, users, gatewayRegistry, provisioningCodes, desiredState, cross-home
    await assertFails(get(ref(gwDb, 'homes/home-demo-01/members')));
    await assertFails(get(ref(gwDb, 'homes/home-demo-01/auditLogs')));
    await assertFails(get(ref(gwDb, 'users/u-admin-01')));
    await assertFails(get(ref(gwDb, 'homes/home-demo-01/gatewayRegistry')));
    await assertFails(get(ref(gwDb, 'homes/home-demo-01/gatewayProvisioningCodes')));
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/devices/lamp-01/desiredState/power'), 'OFF')
    );
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/sensors/sensor-temp-01/kind'), 'MOTION')
    );
    await assertFails(get(ref(gwDb, 'homes/home-other-02/devices')));
  });

  it('immediately denies revoked gateway and stale tokenVersion (TC-038)', async () => {
    const revokedDb = testEnv
      .authenticatedContext('gw-revoked-01', {
        isGateway: true,
        homeId: 'home-demo-01',
        gatewayId: 'gw-revoked-01',
        tokenVersion: 3,
      })
      .database(DB_URL);

    const staleVersionDb = testEnv
      .authenticatedContext('gw-active-01', {
        isGateway: true,
        homeId: 'home-demo-01',
        gatewayId: 'gw-active-01',
        tokenVersion: 1, // rotated away; registry has tokenVersion=2
      })
      .database(DB_URL);

    await assertFails(
      set(ref(revokedDb, 'homes/home-demo-01/devices/lamp-01/connection'), 'OFFLINE')
    );
    await assertFails(
      set(ref(staleVersionDb, 'homes/home-demo-01/devices/lamp-01/connection'), 'OFFLINE')
    );
  });

  it('rejects invalid command transitions and biometric keys (TC-019, TC-031)', async () => {
    const gwDb = testEnv
      .authenticatedContext('gw-active-01', {
        isGateway: true,
        homeId: 'home-demo-01',
        gatewayId: 'gw-active-01',
        tokenVersion: 2,
      })
      .database(DB_URL);

    // PENDING -> SUCCESS or PENDING -> TIMEOUT rejected; terminal SUCCESS -> PENDING rejected
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/commands/cmd-pending-01/status'), 'SUCCESS')
    );
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/commands/cmd-pending-01/status'), 'TIMEOUT')
    );
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/commands/cmd-success-01/status'), 'PENDING')
    );

    // Biometric keys rejected on reportedState and sensors
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/devices/lamp-01/reportedState'), {
        power: 'ON',
        embedding: [0.1, 0.2],
      })
    );
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/sensors/sensor-temp-01/reading'), {
        quality: 'VALID',
        photo: 'base64-forbidden',
      })
    );
  });
});
