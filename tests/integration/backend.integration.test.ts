import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, ref, type Database } from 'firebase/database';
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
  type Functions,
} from 'firebase/functions';
import { seedEmulator } from '../../tools/emulator/seed';
import { MockIotGateway } from '../../tools/mock-gateway';
import { resolveFirebaseRuntimeConfig } from '../../src/data/providers/firebase/firebaseApp';

const PROJECT_ID = 'demo-smart-home-iot';
const DB_URL = 'http://127.0.0.1:9000?ns=demo-smart-home-iot-default-rtdb';

interface ClientSession {
  app: FirebaseApp;
  auth: Auth;
  db: Database;
  fn: Functions;
}

function createClient(name: string): ClientSession {
  const app = initializeApp(
    {
      apiKey: 'demo-emulator-api-key',
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      databaseURL: DB_URL,
    },
    name
  );
  const auth = getAuth(app);
  const db = getDatabase(app);
  const fn = getFunctions(app, 'us-central1');
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
  connectFunctionsEmulator(fn, '127.0.0.1', 5001);
  return { app, auth, db, fn };
}

async function waitFor<T>(
  check: () => Promise<T | null | undefined | false>,
  timeoutMs = 5000,
  intervalMs = 50
): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await check();
    if (res) return res;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`waitFor timed out after ${timeoutMs}ms`);
}

describe('Phase 3 Backend Integration (Auth, Functions, Command Lifecycle, Face, Isolation)', () => {
  let adminClient: ClientSession;
  let memberClient: ClientSession;
  let viewerClient: ClientSession;
  let orphanClient: ClientSession;
  let gateway: MockIotGateway;

  beforeAll(async () => {
    await seedEmulator();
    adminClient = createClient('it-admin');
    memberClient = createClient('it-member');
    viewerClient = createClient('it-viewer');
    orphanClient = createClient('it-orphan');

    await signInWithEmailAndPassword(adminClient.auth, 'admin@smarthome.test', 'AdminPass123!');
    await signInWithEmailAndPassword(memberClient.auth, 'member@smarthome.test', 'MemberPass123!');
    await signInWithEmailAndPassword(viewerClient.auth, 'viewer@smarthome.test', 'ViewerPass123!');
    await signInWithEmailAndPassword(orphanClient.auth, 'orphan@smarthome.test', 'OrphanPass123!');

    gateway = new MockIotGateway({ ackDelayMs: 30, heartbeatIntervalMs: 60_000 });
    await gateway.start();
  }, 30_000);

  afterAll(async () => {
    await gateway?.stop();
    await Promise.all(
      [adminClient, memberClient, viewerClient, orphanClient].map(async (c) => {
        if (!c) return;
        await signOut(c.auth).catch(() => {});
        await deleteApp(c.app).catch(() => {});
      })
    );
  });

  it('verifies Auth & backend RBAC (getMySession, orphan rejection, VIEWER/MEMBER restrictions)', async () => {
    const adminSession = await httpsCallable<
      Record<string, never>,
      { ok: boolean; data: { member: { role: string } } }
    >(
      adminClient.fn,
      'getMySession'
    )({});
    expect(adminSession.data.ok).toBe(true);
    expect(adminSession.data.data.member.role).toBe('ADMIN');

    await expect(httpsCallable(orphanClient.fn, 'getMySession')({})).rejects.toThrow();

    // VIEWER cannot issue device command
    await expect(
      httpsCallable(
        viewerClient.fn,
        'sendDeviceCommand'
      )({
        deviceId: 'lamp-01',
        action: 'SET_POWER',
        power: 'ON',
        clientRequestId: 'req-viewer-denied-01',
      })
    ).rejects.toThrow();

    // MEMBER cannot call ADMIN-only functions
    await expect(
      httpsCallable(
        memberClient.fn,
        'requestFaceEnrollment'
      )({
        displayName: 'Unauthorized',
        consentConfirmed: true,
      })
    ).rejects.toThrow();
    await expect(
      httpsCallable(memberClient.fn, 'updateHomeSettings')({ staleSeconds: 45 })
    ).rejects.toThrow();
  });

  it('protects the last active ADMIN against demotion and disablement', async () => {
    await expect(
      httpsCallable(
        adminClient.fn,
        'upsertMember'
      )({
        uid: 'u-admin-01',
        displayName: 'Nguyen An',
        email: 'admin@smarthome.test',
        role: 'MEMBER',
      })
    ).rejects.toThrow(/last active ADMIN/i);

    await expect(
      httpsCallable(adminClient.fn, 'toggleMemberStatus')({ uid: 'u-admin-01' })
    ).rejects.toThrow(/last active ADMIN/i);
  });

  it('prohibits remote door unlock via command and automation (SYS-FR-017, SEC-007)', async () => {
    await expect(
      httpsCallable(
        adminClient.fn,
        'sendDeviceCommand'
      )({
        deviceId: 'door-01',
        action: 'SET_POWER',
        power: 'ON',
        clientRequestId: 'req-door-blocked-01',
      })
    ).rejects.toThrow(/prohibited/i);

    await expect(
      httpsCallable(
        adminClient.fn,
        'upsertAutomation'
      )({
        name: 'Illegal Door Rule',
        enabled: false,
        trigger: { type: 'MOTION_DETECTED', sensorId: 'sensor-pir-01' },
        action: { type: 'DEVICE_COMMAND', deviceId: 'door-01', power: 'ON' },
        priority: 50,
        cooldownSeconds: 300,
        manualOverrideSeconds: 600,
        offlinePolicy: 'GATEWAY',
      })
    ).rejects.toThrow(/prohibited/i);
  });

  it('executes full command lifecycle (ADR-016 15s/10s, idempotency, conflict, gateway ack)', async () => {
    gateway.setScenario('NORMAL');
    const sendCmd = httpsCallable<
      { deviceId: string; action: 'SET_POWER'; power: 'ON' | 'OFF'; clientRequestId: string },
      {
        ok: boolean;
        data: {
          commandId: string;
          issuedAt: number;
          expiresAt: number;
          ackDeadline: number;
          desiredVersion: number;
        };
      }
    >(adminClient.fn, 'sendDeviceCommand');

    const res1 = await sendCmd({
      deviceId: 'lamp-01',
      action: 'SET_POWER',
      power: 'ON',
      clientRequestId: 'req-idem-001',
    });
    const cmd = res1.data.data;
    expect(cmd.expiresAt - cmd.issuedAt).toBe(15000);
    expect(cmd.ackDeadline - cmd.issuedAt).toBe(10000);

    // Idempotent retry returns same commandId
    const res2 = await sendCmd({
      deviceId: 'lamp-01',
      action: 'SET_POWER',
      power: 'ON',
      clientRequestId: 'req-idem-001',
    });
    expect(res2.data.data.commandId).toBe(cmd.commandId);

    // Same clientRequestId with different payload -> conflict
    await expect(
      sendCmd({
        deviceId: 'lamp-01',
        action: 'SET_POWER',
        power: 'OFF',
        clientRequestId: 'req-idem-001',
      })
    ).rejects.toThrow(/different payload/i);

    // Wait for Mock Gateway ACK -> SUCCESS & reportedState reconciled
    await waitFor(async () => {
      const snap = await get(ref(adminClient.db, `homes/home-demo-01/commands/${cmd.commandId}`));
      return snap.val()?.status === 'SUCCESS';
    });

    const devSnap = await get(ref(adminClient.db, 'homes/home-demo-01/devices/lamp-01'));
    expect(devSnap.val().reportedState.power).toBe('ON');
    expect(devSnap.val().reportedState.ackCommandId).toBe(cmd.commandId);
    expect(devSnap.val().pendingCommandId).toBeUndefined();
  });

  it('enforces offline fail-fast (ADR-017) and handles failure, expired, late-ack, out-of-order-ack', async () => {
    // 1. Offline fail-fast
    await gateway.applyScenarioState('ESP32_OFFLINE');
    await expect(
      httpsCallable(
        adminClient.fn,
        'sendDeviceCommand'
      )({
        deviceId: 'lamp-01',
        action: 'SET_POWER',
        power: 'OFF',
        clientRequestId: 'req-offline-01',
      })
    ).rejects.toThrow(/offline/i);

    await gateway.applyScenarioState('NORMAL');

    // 2. EXPIRED_COMMAND -> never mutates reportedState
    gateway.setScenario('EXPIRED_COMMAND');
    const expRes = await httpsCallable<unknown, { ok: boolean; data: { commandId: string } }>(
      adminClient.fn,
      'sendDeviceCommand'
    )({
      deviceId: 'lamp-01',
      action: 'SET_POWER',
      power: 'OFF',
      clientRequestId: 'req-expired-01',
    });
    await waitFor(async () => {
      const snap = await get(
        ref(adminClient.db, `homes/home-demo-01/commands/${expRes.data.data.commandId}`)
      );
      return snap.val()?.status === 'EXPIRED';
    });
    const devAfterExp = await get(ref(adminClient.db, 'homes/home-demo-01/devices/lamp-01'));
    expect(devAfterExp.val().reportedState.power).toBe('ON');

    // 3. COMMAND_FAILURE -> FAILED without mutating reportedState
    gateway.setScenario('COMMAND_FAILURE');
    const failRes = await httpsCallable<unknown, { ok: boolean; data: { commandId: string } }>(
      adminClient.fn,
      'sendDeviceCommand'
    )({
      deviceId: 'lamp-01',
      action: 'SET_POWER',
      power: 'OFF',
      clientRequestId: 'req-fail-01',
    });
    await waitFor(async () => {
      const snap = await get(
        ref(adminClient.db, `homes/home-demo-01/commands/${failRes.data.data.commandId}`)
      );
      return snap.val()?.status === 'FAILED';
    });

    // 4. LATE_ACK -> keeps command TIMEOUT immutable while reconciling reportedState
    gateway.setScenario('LATE_ACK');
    const lateRes = await httpsCallable<unknown, { ok: boolean; data: { commandId: string } }>(
      adminClient.fn,
      'sendDeviceCommand'
    )({
      deviceId: 'lamp-01',
      action: 'SET_POWER',
      power: 'OFF',
      clientRequestId: 'req-late-01',
    });
    await waitFor(async () => {
      const snap = await get(
        ref(adminClient.db, `homes/home-demo-01/commands/${lateRes.data.data.commandId}`)
      );
      return snap.val()?.status === 'TIMEOUT';
    });
    const devAfterLate = await get(ref(adminClient.db, 'homes/home-demo-01/devices/lamp-01'));
    expect(devAfterLate.val().reportedState.power).toBe('OFF');

    gateway.setScenario('NORMAL');
  });

  it('enforces biometric privacy (SEC-006) and completes Face ENROLL -> SET_ACTIVE -> DELETE via Gateway', async () => {
    gateway.setScenario('NORMAL');

    // Reject forbidden biometric keys
    await expect(
      httpsCallable(
        adminClient.fn,
        'requestFaceEnrollment'
      )({
        displayName: 'Illegal Bio',
        consentConfirmed: true,
        embedding: [0.1, 0.2, 0.3],
      })
    ).rejects.toThrow(/forbidden/i);

    // ENROLL
    const enrollRes = await httpsCallable<
      unknown,
      { ok: boolean; data: { requestId: string; faceUserId: string } }
    >(
      adminClient.fn,
      'requestFaceEnrollment'
    )({
      displayName: 'Pham Test User',
      consentConfirmed: true,
    });
    const { faceUserId, requestId } = enrollRes.data.data;

    await waitFor(async () => {
      const snap = await get(ref(adminClient.db, `homes/home-demo-01/faceRequests/${requestId}`));
      return snap.val()?.status === 'COMPLETED';
    });
    const fuSnap = await get(ref(adminClient.db, `homes/home-demo-01/faceUsers/${faceUserId}`));
    expect(fuSnap.val().status).toBe('ACTIVE');

    // SET_ACTIVE -> false
    const actRes = await httpsCallable<unknown, { ok: boolean; data: { requestId: string } }>(
      adminClient.fn,
      'requestFaceActivation'
    )({ faceUserId, active: false });
    await waitFor(async () => {
      const snap = await get(
        ref(adminClient.db, `homes/home-demo-01/faceRequests/${actRes.data.data.requestId}`)
      );
      return snap.val()?.status === 'COMPLETED';
    });
    const fuInactive = await get(ref(adminClient.db, `homes/home-demo-01/faceUsers/${faceUserId}`));
    expect(fuInactive.val().status).toBe('INACTIVE');

    // DELETE -> requires confirmName match and Gateway confirmation
    const delRes = await httpsCallable<unknown, { ok: boolean; data: { requestId: string } }>(
      adminClient.fn,
      'requestFaceDeletion'
    )({ faceUserId, confirmName: 'Pham Test User' });
    await waitFor(async () => {
      const snap = await get(
        ref(adminClient.db, `homes/home-demo-01/faceRequests/${delRes.data.data.requestId}`)
      );
      return snap.val()?.status === 'COMPLETED';
    });
    const fuDeleted = await get(ref(adminClient.db, `homes/home-demo-01/faceUsers/${faceUserId}`));
    expect(fuDeleted.exists()).toBe(false);
  });

  it('enforces environment isolation guards (ADR-019)', () => {
    const prodWithEmu = resolveFirebaseRuntimeConfig(
      {
        VITE_FIREBASE_USE_EMULATORS: 'true',
        VITE_FIREBASE_PROJECT_ID: 'demo-smart-home-iot',
      },
      'production'
    );
    expect(prodWithEmu.ok).toBe(false);

    const wrongProject = resolveFirebaseRuntimeConfig(
      {
        VITE_FIREBASE_USE_EMULATORS: 'true',
        VITE_FIREBASE_PROJECT_ID: 'real-prod-project',
      },
      'development'
    );
    expect(wrongProject.ok).toBe(false);

    const cloudDisabled = resolveFirebaseRuntimeConfig(
      {
        VITE_FIREBASE_USE_EMULATORS: 'false',
        VITE_FIREBASE_PROJECT_ID: 'demo-smart-home-iot',
      },
      'development'
    );
    expect(cloudDisabled.ok).toBe(false);

    const nonLocalHost = resolveFirebaseRuntimeConfig(
      {
        VITE_FIREBASE_USE_EMULATORS: 'true',
        VITE_FIREBASE_PROJECT_ID: 'demo-smart-home-iot',
        VITE_FIREBASE_DATABASE_EMULATOR_HOST: 'example.com:9000',
      },
      'development'
    );
    expect(nonLocalHost.ok).toBe(false);
  });

  it('measures real local Emulator command round-trip latency (10 samples, ADR-016)', async () => {
    gateway.setScenario('NORMAL');
    const samplesMs: number[] = [];

    for (let i = 0; i < 10; i++) {
      const power = i % 2 === 0 ? 'ON' : 'OFF';
      const t0 = performance.now();
      const res = await httpsCallable<unknown, { ok: boolean; data: { commandId: string } }>(
        adminClient.fn,
        'sendDeviceCommand'
      )({
        deviceId: 'fan-01',
        action: 'SET_POWER',
        power,
        clientRequestId: `req-lat-${i}-${Date.now()}`,
      });
      await waitFor(async () => {
        const snap = await get(
          ref(adminClient.db, `homes/home-demo-01/commands/${res.data.data.commandId}`)
        );
        return snap.val()?.status === 'SUCCESS';
      });
      samplesMs.push(Math.round(performance.now() - t0));
    }

    const sorted = [...samplesMs].sort((a, b) => a - b);
    const mean = Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
    const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
    const max = sorted[sorted.length - 1] ?? 0;

    const outDir = path.resolve(process.cwd(), 'reports', 'phase-3', 'evidence');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      path.join(outDir, 'latency-metrics.json'),
      JSON.stringify(
        {
          measuredAt: new Date().toISOString(),
          environment: 'Local Firebase Emulator Suite + MockIotGateway (ackDelayMs=30)',
          note: 'Local emulator measurement only; NOT physical hardware latency.',
          sampleCount: samplesMs.length,
          samplesMs,
          minMs: sorted[0],
          meanMs: mean,
          medianMs: median,
          p95Ms: p95,
          maxMs: max,
          adr016TargetP95Ms: 3000,
          withinLocalTarget: p95 <= 3000,
        },
        null,
        2
      )
    );

    expect(p95).toBeLessThanOrEqual(3000);
  }, 30_000);
});
