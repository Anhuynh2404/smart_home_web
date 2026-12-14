/**
 * Smart Home IoT — Local Firebase Emulator Seed Script (Phase 3 / V0.4-dev)
 *
 * SAFETY GUARD (ADR-002, ADR-019):
 * Refuses to run unless BOTH FIREBASE_AUTH_EMULATOR_HOST and FIREBASE_DATABASE_EMULATOR_HOST
 * point to 127.0.0.1 / localhost AND projectId is "demo-smart-home-iot".
 */
import { admin } from './adminClient';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-smart-home-iot';
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const DB_HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000';

function assertLocalEmulatorOnly(): void {
  if (PROJECT_ID !== 'demo-smart-home-iot') {
    throw new Error(
      `[SEED GUARD] Refusing to seed project "${PROJECT_ID}". Only "demo-smart-home-iot" is allowed.`
    );
  }
  const isLocal = (h: string) => h.startsWith('127.0.0.1:') || h.startsWith('localhost:');
  if (!isLocal(AUTH_HOST) || !isLocal(DB_HOST)) {
    throw new Error(
      `[SEED GUARD] Emulator hosts must be localhost/127.0.0.1. Got auth="${AUTH_HOST}", db="${DB_HOST}".`
    );
  }
  process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
  process.env.FIREBASE_DATABASE_EMULATOR_HOST = DB_HOST;
}

export interface SeedAccount {
  uid: string;
  email: string;
  password: string;
  displayName: string;
  role?: 'ADMIN' | 'MEMBER' | 'VIEWER';
  status?: 'ACTIVE' | 'DISABLED';
  homeId?: string;
}

export const SEED_ACCOUNTS: SeedAccount[] = [
  {
    uid: 'u-admin-01',
    email: 'admin@smarthome.test',
    password: 'AdminPass123!',
    displayName: 'Nguyen An (Emulator Admin)',
    role: 'ADMIN',
    status: 'ACTIVE',
    homeId: 'home-demo-01',
  },
  {
    uid: 'u-member-01',
    email: 'member@smarthome.test',
    password: 'MemberPass123!',
    displayName: 'Tran Minh (Member)',
    role: 'MEMBER',
    status: 'ACTIVE',
    homeId: 'home-demo-01',
  },
  {
    uid: 'u-viewer-01',
    email: 'viewer@smarthome.test',
    password: 'ViewerPass123!',
    displayName: 'Le Hoa (Viewer)',
    role: 'VIEWER',
    status: 'ACTIVE',
    homeId: 'home-demo-01',
  },
  {
    uid: 'u-disabled-01',
    email: 'disabled@smarthome.test',
    password: 'DisabledPass123!',
    displayName: 'Pham Binh (Disabled)',
    role: 'MEMBER',
    status: 'DISABLED',
    homeId: 'home-demo-01',
  },
  {
    uid: 'u-orphan-01',
    email: 'orphan@smarthome.test',
    password: 'OrphanPass123!',
    displayName: 'No Home User',
  },
  {
    uid: 'u-otherhome-01',
    email: 'otherhome@smarthome.test',
    password: 'OtherHome123!',
    displayName: 'Other Home Admin',
    role: 'ADMIN',
    status: 'ACTIVE',
    homeId: 'home-isolation-02',
  },
];

export async function seedEmulator(): Promise<void> {
  assertLocalEmulatorOnly();

  const databaseURL = `http://${DB_HOST}?ns=${PROJECT_ID}-default-rtdb`;
  if (admin.apps.length === 0) {
    admin.initializeApp({ projectId: PROJECT_ID, databaseURL });
  }

  const auth = admin.auth();
  const db = admin.database();
  const now = Date.now();

  // 1. Ensure Auth Emulator users
  for (const acc of SEED_ACCOUNTS) {
    try {
      await auth.deleteUser(acc.uid);
    } catch {
      // ignore if absent
    }
    try {
      const byEmail = await auth.getUserByEmail(acc.email);
      await auth.deleteUser(byEmail.uid);
    } catch {
      // ignore if absent
    }

    await auth.createUser({
      uid: acc.uid,
      email: acc.email,
      password: acc.password,
      displayName: acc.displayName,
      emailVerified: true,
      disabled: acc.status === 'DISABLED',
    });

    if (acc.homeId && acc.role) {
      await auth.setCustomUserClaims(acc.uid, {
        homeId: acc.homeId,
        role: acc.role,
      });
    }
  }

  // 2. Build deterministic RTDB tree
  const usersTree: Record<string, unknown> = {};
  for (const acc of SEED_ACCOUNTS) {
    if (!acc.homeId) continue; // orphan intentionally has no /users/{uid} home assignment
    usersTree[acc.uid] = {
      uid: acc.uid,
      displayName: acc.displayName,
      email: acc.email,
      locale: 'vi',
      theme: 'system',
      homeId: acc.homeId,
      createdAt: now - 86_400_000 * 7,
      schemaVersion: 1,
    };
  }

  // Generate 24h hourly telemetry buckets
  const tempHourly: Record<string, { min: number; max: number; avg: number; count: number }> = {};
  const humHourly: Record<string, { min: number; max: number; avg: number; count: number }> = {};
  for (let i = 23; i >= 0; i--) {
    const d = new Date(now - i * 3_600_000);
    const bucket =
      `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}` +
      `${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}`;
    const baseT = Number((26.2 + Math.sin(i / 4) * 1.8).toFixed(1));
    const baseH = Number((60 + Math.cos(i / 4) * 6).toFixed(1));
    tempHourly[bucket] = {
      min: Number((baseT - 0.4).toFixed(1)),
      max: Number((baseT + 0.5).toFixed(1)),
      avg: baseT,
      count: 60,
    };
    humHourly[bucket] = {
      min: Number((baseH - 2).toFixed(1)),
      max: Number((baseH + 2).toFixed(1)),
      avg: baseH,
      count: 60,
    };
  }

  const rootData = {
    users: usersTree,
    homes: {
      'home-demo-01': {
        profile: {
          homeId: 'home-demo-01',
          name: 'Smart Home Lab (Emulator)',
          timezone: 'Asia/Ho_Chi_Minh',
          settings: {
            staleSeconds: 30,
            commandTtlMs: 15000,
            ackDeadlineMs: 10000,
            telemetryIntervalS: 10,
          },
          createdAt: now - 86_400_000 * 14,
          schemaVersion: 1,
        },
        members: {
          'u-admin-01': {
            uid: 'u-admin-01',
            role: 'ADMIN',
            status: 'ACTIVE',
            createdAt: now - 86_400_000 * 14,
            updatedAt: now - 3_600_000,
            lastLoginAt: now - 60_000,
            schemaVersion: 1,
          },
          'u-member-01': {
            uid: 'u-member-01',
            role: 'MEMBER',
            status: 'ACTIVE',
            invitedBy: 'u-admin-01',
            createdAt: now - 86_400_000 * 10,
            updatedAt: now - 7_200_000,
            lastLoginAt: now - 300_000,
            schemaVersion: 1,
          },
          'u-viewer-01': {
            uid: 'u-viewer-01',
            role: 'VIEWER',
            status: 'ACTIVE',
            invitedBy: 'u-admin-01',
            createdAt: now - 86_400_000 * 5,
            updatedAt: now - 7_200_000,
            schemaVersion: 1,
          },
          'u-disabled-01': {
            uid: 'u-disabled-01',
            role: 'MEMBER',
            status: 'DISABLED',
            invitedBy: 'u-admin-01',
            createdAt: now - 86_400_000 * 5,
            updatedAt: now - 3_600_000,
            schemaVersion: 1,
          },
        },
        system: {
          gateway: {
            gatewayId: 'gw-pi3b-sim-01',
            status: 'ONLINE',
            lastSeen: now,
            updatedAt: now,
            version: '0.4.0-sim',
            mqttBrokerUp: true,
            cpuTempC: 48.5,
            memUsedMb: 380,
            memTotalMb: 920,
            throttledFlags: '0x0',
            eventQueueDepth: 0,
            schemaVersion: 1,
          },
          faceService: {
            state: 'RUNNING',
            modelVersion: 'sim-cnn-arcface-int8-v0',
            lastDecisionAt: now - 120_000,
            lastLatencyMs: 610,
            activeUsers: 2,
            updatedAt: now,
            schemaVersion: 1,
          },
          nodes: {
            'node-esp32c3-01': {
              nodeId: 'node-esp32c3-01',
              type: 'ESP32C3',
              status: 'ONLINE',
              lastSeen: now,
              fwVersion: '0.4.0-sim',
              rssiDbm: -54,
              updatedAt: now,
              schemaVersion: 1,
            },
          },
        },
        devices: {
          'lamp-01': {
            deviceId: 'lamp-01',
            type: 'LAMP',
            name: 'Living Room 12V Lamp',
            nodeId: 'node-esp32c3-01',
            controllable: true,
            hardwareStatus: 'CONFIRMED',
            desiredState: {
              power: 'OFF',
              version: 1,
              commandId: '01JEMU00000000000000000001',
              updatedAt: now - 300_000,
              requestedBy: 'u-admin-01',
            },
            reportedState: {
              power: 'OFF',
              ackCommandId: '01JEMU00000000000000000001',
              ackVersion: 1,
              feedbackMode: 'OPEN_LOOP',
              reportedAt: now - 299_500,
            },
            connection: 'ONLINE',
            lastSeen: now,
            updatedAt: now,
            schemaVersion: 1,
          },
          'fan-01': {
            deviceId: 'fan-01',
            type: 'FAN',
            name: 'Living Room 12V Fan',
            nodeId: 'node-esp32c3-01',
            controllable: true,
            hardwareStatus: 'CONFIRMED',
            desiredState: {
              power: 'ON',
              version: 1,
              commandId: '01JEMU00000000000000000002',
              updatedAt: now - 600_000,
              requestedBy: 'u-admin-01',
            },
            reportedState: {
              power: 'ON',
              ackCommandId: '01JEMU00000000000000000002',
              ackVersion: 1,
              feedbackMode: 'OPEN_LOOP',
              reportedAt: now - 599_400,
            },
            connection: 'ONLINE',
            lastSeen: now,
            updatedAt: now,
            schemaVersion: 1,
          },
          'door-01': {
            deviceId: 'door-01',
            type: 'DOOR_LOCK',
            name: 'Front Door Lock',
            nodeId: 'node-door-tbd',
            controllable: false,
            hardwareStatus: 'TBD',
            reportedState: {
              lock: 'UNKNOWN',
              position: 'UNKNOWN',
              feedbackMode: 'OPEN_LOOP',
            },
            connection: 'UNKNOWN',
            lastSeen: 0,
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
            name: 'Living Room Temperature',
            unit: 'C',
            enabled: true,
            reading: { value: 27.4, quality: 'VALID', measuredAt: now },
            lastSeen: now,
            updatedAt: now,
            schemaVersion: 1,
          },
          'sensor-hum-01': {
            sensorId: 'sensor-hum-01',
            nodeId: 'node-esp32c3-01',
            kind: 'HUMIDITY',
            model: 'DHT22',
            name: 'Living Room Humidity',
            unit: 'PERCENT',
            enabled: true,
            reading: { value: 62.0, quality: 'VALID', measuredAt: now },
            lastSeen: now,
            updatedAt: now,
            schemaVersion: 1,
          },
          'sensor-pir-01': {
            sensorId: 'sensor-pir-01',
            nodeId: 'node-esp32c3-01',
            kind: 'MOTION',
            model: 'HC-SR501',
            name: 'Entryway PIR Motion',
            enabled: true,
            reading: { state: 'CLEAR', quality: 'VALID', measuredAt: now },
            lastSeen: now,
            updatedAt: now,
            schemaVersion: 1,
          },
        },
        telemetryHistory: {
          hourly: {
            'sensor-temp-01': tempHourly,
            'sensor-hum-01': humHourly,
          },
        },
        faceUsers: {
          fu_01JEMU00000000000000000001: {
            faceUserId: 'fu_01JEMU00000000000000000001',
            displayName: 'Nguyen An',
            status: 'ACTIVE',
            linkedUid: 'u-admin-01',
            sampleCount: 5,
            modelVersion: 'sim-cnn-arcface-int8-v0',
            consentRecordedAt: now - 86_400_000 * 3,
            consentRecordedBy: 'u-admin-01',
            enrolledAt: now - 86_400_000 * 3 + 30_000,
            createdAt: now - 86_400_000 * 3,
            updatedAt: now - 86_400_000 * 3 + 30_000,
            schemaVersion: 1,
          },
          fu_01JEMU00000000000000000002: {
            faceUserId: 'fu_01JEMU00000000000000000002',
            displayName: 'Tran Minh',
            status: 'ACTIVE',
            linkedUid: 'u-member-01',
            sampleCount: 5,
            modelVersion: 'sim-cnn-arcface-int8-v0',
            consentRecordedAt: now - 86_400_000 * 2,
            consentRecordedBy: 'u-admin-01',
            enrolledAt: now - 86_400_000 * 2 + 25_000,
            createdAt: now - 86_400_000 * 2,
            updatedAt: now - 86_400_000 * 2 + 25_000,
            schemaVersion: 1,
          },
        },
        faceRequests: {},
        accessEvents: {
          '3f2b8a52-7f2e-4a56-9d0f-1b8d3c4a5e61': {
            eventId: '3f2b8a52-7f2e-4a56-9d0f-1b8d3c4a5e61',
            ts: now - 120_000,
            gatewayId: 'gw-pi3b-sim-01',
            faceUserId: 'fu_01JEMU00000000000000000001',
            recognition: {
              result: 'ACCEPTED',
              reason: 'ok',
              score: 0.81,
              margin: 0.22,
              latencyMs: 610,
              modelVersion: 'sim-cnn-arcface-int8-v0',
            },
            authorization: { result: 'GRANTED', reason: 'OK' },
            actuator: { result: 'UNAVAILABLE' },
            doorState: { lock: 'UNKNOWN', position: 'UNKNOWN' },
            schemaVersion: 1,
          },
        },
        automation: {
          '01JEMU000000000000000000A1': {
            ruleId: '01JEMU000000000000000000A1',
            name: 'Auto Fan when Temp > 30C',
            enabled: false,
            trigger: { type: 'TEMPERATURE_ABOVE', sensorId: 'sensor-temp-01', threshold: 30 },
            action: { type: 'DEVICE_COMMAND', deviceId: 'fan-01', power: 'ON' },
            priority: 50,
            cooldownSeconds: 300,
            manualOverrideSeconds: 600,
            offlinePolicy: 'GATEWAY',
            createdBy: 'u-admin-01',
            updatedAt: now - 3_600_000,
            schemaVersion: 1,
          },
        },
        notifications: {
          'u-admin-01': {
            '01JEMU000000000000000000N1': {
              notificationId: '01JEMU000000000000000000N1',
              type: 'SYSTEM_WARNING',
              severity: 'INFO',
              titleKey: 'notif.emulator_ready.title',
              bodyKey: 'notif.emulator_ready.body',
              createdAt: now - 60_000,
              read: false,
              schemaVersion: 1,
            },
          },
          'u-member-01': {
            '01JEMU000000000000000000N2': {
              notificationId: '01JEMU000000000000000000N2',
              type: 'SYSTEM_WARNING',
              severity: 'INFO',
              titleKey: 'notif.emulator_ready.title',
              bodyKey: 'notif.emulator_ready.body',
              createdAt: now - 60_000,
              read: false,
              schemaVersion: 1,
            },
          },
        },
        auditLogs: {
          '01JEMU000000000000000000L1': {
            auditId: '01JEMU000000000000000000L1',
            ts: now - 60_000,
            actorUid: 'system',
            actorRole: 'SYSTEM',
            action: 'EMULATOR_SEEDED',
            targetType: 'home',
            targetId: 'home-demo-01',
            outcome: 'SUCCESS',
            schemaVersion: 1,
          },
        },
        systemEvents: {
          '01JEMU000000000000000000E1': {
            eventId: '01JEMU000000000000000000E1',
            ts: now - 60_000,
            level: 'INFO',
            source: 'GATEWAY',
            category: 'SYSTEM',
            code: 'EMULATOR_BOOT',
            messageKey: 'event.emulator_boot',
            schemaVersion: 1,
          },
        },
      },
      'home-isolation-02': {
        profile: {
          homeId: 'home-isolation-02',
          name: 'Isolated Home 02',
          timezone: 'Asia/Ho_Chi_Minh',
          settings: {
            staleSeconds: 30,
            commandTtlMs: 15000,
            ackDeadlineMs: 10000,
            telemetryIntervalS: 10,
          },
          createdAt: now - 86_400_000,
          schemaVersion: 1,
        },
        members: {
          'u-otherhome-01': {
            uid: 'u-otherhome-01',
            role: 'ADMIN',
            status: 'ACTIVE',
            createdAt: now - 86_400_000,
            updatedAt: now - 86_400_000,
            schemaVersion: 1,
          },
        },
        devices: {
          'lamp-other-01': {
            deviceId: 'lamp-other-01',
            type: 'LAMP',
            name: 'Other Home Lamp',
            nodeId: 'node-other-01',
            controllable: true,
            hardwareStatus: 'CONFIRMED',
            reportedState: { power: 'OFF', feedbackMode: 'OPEN_LOOP' },
            connection: 'ONLINE',
            lastSeen: now,
            updatedAt: now,
            schemaVersion: 1,
          },
        },
      },
    },
  };

  await db.ref('/').set(rootData);
  console.log(
    `[SEED OK] Seeded ${SEED_ACCOUNTS.length} accounts & 2 homes into local emulator (${PROJECT_ID}).`
  );
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('tools/emulator/seed.ts');

if (isDirectRun) {
  seedEmulator()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SEED FAILED]', err);
      process.exit(1);
    });
}
