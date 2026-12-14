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

async function seedMinimalRulesFixture(): Promise<void> {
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
        'u-member-01': {
          uid: 'u-member-01',
          displayName: 'Member',
          email: 'member@smarthome.test',
          locale: 'vi',
          theme: 'system',
          homeId: 'home-demo-01',
          createdAt: now,
          schemaVersion: 1,
        },
        'u-viewer-01': {
          uid: 'u-viewer-01',
          displayName: 'Viewer',
          email: 'viewer@smarthome.test',
          locale: 'vi',
          theme: 'system',
          homeId: 'home-demo-01',
          createdAt: now,
          schemaVersion: 1,
        },
      },
      homes: {
        'home-demo-01': {
          profile: { homeId: 'home-demo-01', name: 'Demo', schemaVersion: 1 },
          members: {
            'u-admin-01': { uid: 'u-admin-01', role: 'ADMIN', status: 'ACTIVE', schemaVersion: 1 },
            'u-member-01': {
              uid: 'u-member-01',
              role: 'MEMBER',
              status: 'ACTIVE',
              schemaVersion: 1,
            },
            'u-viewer-01': {
              uid: 'u-viewer-01',
              role: 'VIEWER',
              status: 'ACTIVE',
              schemaVersion: 1,
            },
            'u-disabled-01': {
              uid: 'u-disabled-01',
              role: 'MEMBER',
              status: 'DISABLED',
              schemaVersion: 1,
            },
          },
          devices: {
            'lamp-01': {
              deviceId: 'lamp-01',
              type: 'LAMP',
              connection: 'ONLINE',
              reportedState: { power: 'OFF', feedbackMode: 'OPEN_LOOP' },
              lastSeen: now,
              updatedAt: now,
              schemaVersion: 1,
            },
          },
          sensors: {
            'sensor-temp-01': { sensorId: 'sensor-temp-01', kind: 'TEMPERATURE', schemaVersion: 1 },
          },
          commands: {
            'cmd-01': {
              commandId: 'cmd-01',
              deviceId: 'lamp-01',
              status: 'PENDING',
              issuedBy: 'u-member-01',
              schemaVersion: 1,
            },
          },
          faceUsers: {
            'fu-01': { faceUserId: 'fu-01', displayName: 'An', status: 'ACTIVE', schemaVersion: 1 },
          },
          faceRequests: {
            'fr-01': { requestId: 'fr-01', type: 'ENROLL', status: 'QUEUED', schemaVersion: 1 },
          },
          accessEvents: {
            'ev-01': { eventId: 'ev-01', ts: now, schemaVersion: 1 },
          },
          automation: {
            'rule-01': { ruleId: 'rule-01', name: 'Rule 1', enabled: false, schemaVersion: 1 },
          },
          notifications: {
            'u-member-01': {
              'n-01': { notificationId: 'n-01', read: false, createdAt: now, schemaVersion: 1 },
            },
          },
          auditLogs: {
            'a-01': {
              auditId: 'a-01',
              ts: now,
              action: 'SEED',
              outcome: 'SUCCESS',
              schemaVersion: 1,
            },
          },
          systemEvents: {
            'se-01': { eventId: 'se-01', ts: now, level: 'INFO', schemaVersion: 1 },
          },
        },
        'home-isolation-02': {
          members: {
            'u-otherhome-01': {
              uid: 'u-otherhome-01',
              role: 'ADMIN',
              status: 'ACTIVE',
              schemaVersion: 1,
            },
          },
        },
      },
    });
  });
}

describe('RTDB Security Rules (SEC-001, SEC-002, SEC-006)', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'database.rules.json'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      database: {
        host: '127.0.0.1',
        port: 9000,
        rules,
      },
    });
  });

  beforeEach(async () => {
    await seedMinimalRulesFixture();
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  it('denies all unauthenticated reads and writes (deny-by-default)', async () => {
    const unauthDb = testEnv.unauthenticatedContext().database(DB_URL);
    await assertFails(get(ref(unauthDb, 'homes/home-demo-01/devices')));
    await assertFails(get(ref(unauthDb, 'users/u-admin-01')));
    await assertFails(
      set(ref(unauthDb, 'homes/home-demo-01/devices/lamp-01/connection'), 'OFFLINE')
    );
  });

  it('enforces cross-home isolation and blocks DISABLED / orphan accounts', async () => {
    const otherHomeDb = testEnv.authenticatedContext('u-otherhome-01').database(DB_URL);
    const disabledDb = testEnv.authenticatedContext('u-disabled-01').database(DB_URL);
    const orphanDb = testEnv.authenticatedContext('u-orphan-01').database(DB_URL);

    await assertFails(get(ref(otherHomeDb, 'homes/home-demo-01/devices')));
    await assertFails(get(ref(otherHomeDb, 'homes/home-demo-01/auditLogs')));
    await assertFails(get(ref(disabledDb, 'homes/home-demo-01/devices')));
    await assertFails(get(ref(orphanDb, 'homes/home-demo-01/devices')));
  });

  it('enforces RBAC read matrix for ADMIN, MEMBER, VIEWER', async () => {
    const adminDb = testEnv.authenticatedContext('u-admin-01').database(DB_URL);
    const memberDb = testEnv.authenticatedContext('u-member-01').database(DB_URL);
    const viewerDb = testEnv.authenticatedContext('u-viewer-01').database(DB_URL);

    // ADMIN reads all home collections
    await assertSucceeds(get(ref(adminDb, 'homes/home-demo-01/devices')));
    await assertSucceeds(get(ref(adminDb, 'homes/home-demo-01/auditLogs')));
    await assertSucceeds(get(ref(adminDb, 'homes/home-demo-01/faceRequests')));
    await assertSucceeds(get(ref(adminDb, 'homes/home-demo-01/systemEvents')));
    await assertSucceeds(get(ref(adminDb, 'homes/home-demo-01/commands')));

    // MEMBER reads devices, sensors, faceUsers, accessEvents, own command, but NOT auditLogs / faceRequests / systemEvents
    await assertSucceeds(get(ref(memberDb, 'homes/home-demo-01/devices')));
    await assertSucceeds(get(ref(memberDb, 'homes/home-demo-01/faceUsers')));
    await assertSucceeds(get(ref(memberDb, 'homes/home-demo-01/accessEvents')));
    await assertSucceeds(get(ref(memberDb, 'homes/home-demo-01/commands/cmd-01')));
    await assertFails(get(ref(memberDb, 'homes/home-demo-01/auditLogs')));
    await assertFails(get(ref(memberDb, 'homes/home-demo-01/faceRequests')));
    await assertFails(get(ref(memberDb, 'homes/home-demo-01/systemEvents')));

    // VIEWER reads devices/sensors but NOT commands, faceUsers, accessEvents, automation, auditLogs
    await assertSucceeds(get(ref(viewerDb, 'homes/home-demo-01/devices')));
    await assertSucceeds(get(ref(viewerDb, 'homes/home-demo-01/sensors')));
    await assertFails(get(ref(viewerDb, 'homes/home-demo-01/commands/cmd-01')));
    await assertFails(get(ref(viewerDb, 'homes/home-demo-01/faceUsers')));
    await assertFails(get(ref(viewerDb, 'homes/home-demo-01/accessEvents')));
    await assertFails(get(ref(viewerDb, 'homes/home-demo-01/automation')));
    await assertFails(get(ref(viewerDb, 'homes/home-demo-01/auditLogs')));
  });

  it('blocks direct client writes to reportedState, desiredState, roles, auditLogs, commands, faceUsers', async () => {
    const adminDb = testEnv.authenticatedContext('u-admin-01').database(DB_URL);
    const viewerDb = testEnv.authenticatedContext('u-viewer-01').database(DB_URL);

    await assertFails(
      set(ref(adminDb, 'homes/home-demo-01/devices/lamp-01/reportedState/power'), 'ON')
    );
    await assertFails(
      set(ref(adminDb, 'homes/home-demo-01/devices/lamp-01/desiredState/power'), 'ON')
    );
    await assertFails(set(ref(viewerDb, 'homes/home-demo-01/members/u-viewer-01/role'), 'ADMIN'));
    await assertFails(
      set(ref(adminDb, 'homes/home-demo-01/auditLogs/a-tamper'), { action: 'FAKE' })
    );
    await assertFails(set(ref(adminDb, 'homes/home-demo-01/commands/cmd-01/status'), 'SUCCESS'));
    await assertFails(
      set(ref(adminDb, 'homes/home-demo-01/faceUsers/fu-02'), {
        faceUserId: 'fu-02',
        displayName: 'Hack',
        embedding: [0.1, 0.2],
      })
    );
  });

  it('allows SELF preference & notification-read updates only, blocking biometric & homeId tampering', async () => {
    const memberDb = testEnv.authenticatedContext('u-member-01').database(DB_URL);

    await assertSucceeds(set(ref(memberDb, 'users/u-member-01/displayName'), 'Tran Minh Updated'));
    await assertSucceeds(set(ref(memberDb, 'users/u-member-01/theme'), 'dark'));
    await assertSucceeds(
      update(ref(memberDb, 'homes/home-demo-01/notifications/u-member-01/n-01'), {
        read: true,
        readAt: Date.now(),
      })
    );

    // Tampering homeId, biometric keys, or creating fake notifications must fail
    await assertFails(set(ref(memberDb, 'users/u-member-01/homeId'), 'home-isolation-02'));
    await assertFails(set(ref(memberDb, 'users/u-member-01/photo'), 'base64-face'));
    await assertFails(
      set(ref(memberDb, 'homes/home-demo-01/notifications/u-member-01/n-fake'), { read: false })
    );
  });

  it('allows Gateway token to update reportedState & append accessEvents, blocking biometric keys and overwrite', async () => {
    const gwDb = testEnv
      .authenticatedContext('gw-pi3b-sim-01', { isGateway: true, homeId: 'home-demo-01' })
      .database(DB_URL);

    await assertSucceeds(
      set(ref(gwDb, 'homes/home-demo-01/devices/lamp-01/reportedState'), {
        power: 'ON',
        feedbackMode: 'OPEN_LOOP',
        reportedAt: Date.now(),
      })
    );
    await assertSucceeds(
      set(ref(gwDb, 'homes/home-demo-01/accessEvents/ev-new-01'), {
        eventId: 'ev-new-01',
        ts: Date.now(),
        schemaVersion: 1,
      })
    );
    // Overwriting existing immutable accessEvent must fail
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/accessEvents/ev-01'), {
        eventId: 'ev-01',
        ts: Date.now(),
        schemaVersion: 1,
      })
    );
    // Biometric key in accessEvent must fail
    await assertFails(
      set(ref(gwDb, 'homes/home-demo-01/accessEvents/ev-bio-01'), {
        eventId: 'ev-bio-01',
        image: 'base64-raw-frame',
        schemaVersion: 1,
      })
    );
  });
});
