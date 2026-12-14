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
import { LocalTimeoutWorker } from '../../tools/emulator/timeoutWorker';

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
  timeoutMs = 6000,
  intervalMs = 40
): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await check();
    if (res) return res;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`waitFor timed out after ${timeoutMs}ms`);
}

describe('Phase 3.1 Verification — CMD-01..CMD-20, Security, Revocation & Modules', () => {
  let adminClient: ClientSession;
  let memberClient: ClientSession;
  let viewerClient: ClientSession;
  let gateway: MockIotGateway;
  let worker: LocalTimeoutWorker;

  beforeAll(async () => {
    await seedEmulator();
    adminClient = createClient('p31-admin');
    memberClient = createClient('p31-member');
    viewerClient = createClient('p31-viewer');

    await signInWithEmailAndPassword(adminClient.auth, 'admin@smarthome.test', 'AdminPass123!');
    await signInWithEmailAndPassword(memberClient.auth, 'member@smarthome.test', 'MemberPass123!');
    await signInWithEmailAndPassword(viewerClient.auth, 'viewer@smarthome.test', 'ViewerPass123!');

    gateway = new MockIotGateway({ ackDelayMs: 25, heartbeatIntervalMs: 60_000 });
    worker = new LocalTimeoutWorker({ homeId: 'home-demo-01', intervalMs: 60_000 });
    await gateway.start();
  }, 30_000);

  afterAll(async () => {
    worker?.stop();
    await gateway?.stop();
    await Promise.all(
      [adminClient, memberClient, viewerClient].map(async (c) => {
        if (!c) return;
        await signOut(c.auth).catch(() => {});
        await deleteApp(c.app).catch(() => {});
      })
    );
  });

  it('CMD-01..CMD-04: executes Lamp ON/OFF and Fan ON/OFF end-to-end with OPEN_LOOP feedback', async () => {
    gateway.setScenario('NORMAL');
    const sendCmd = httpsCallable<
      { deviceId: string; action: 'SET_POWER'; power: 'ON' | 'OFF'; clientRequestId: string },
      { ok: boolean; data: { commandId: string; desiredVersion: number } }
    >(adminClient.fn, 'sendDeviceCommand');

    const cases: Array<{ id: string; deviceId: string; power: 'ON' | 'OFF' }> = [
      { id: 'CMD-01', deviceId: 'lamp-01', power: 'ON' },
      { id: 'CMD-02', deviceId: 'lamp-01', power: 'OFF' },
      { id: 'CMD-03', deviceId: 'fan-01', power: 'ON' },
      { id: 'CMD-04', deviceId: 'fan-01', power: 'OFF' },
    ];

    for (const c of cases) {
      const res = await sendCmd({
        deviceId: c.deviceId,
        action: 'SET_POWER',
        power: c.power,
        clientRequestId: `req-${c.id}-${Date.now()}`,
      });
      await waitFor(async () => {
        const snap = await get(
          ref(adminClient.db, `homes/home-demo-01/commands/${res.data.data.commandId}`)
        );
        return snap.val()?.status === 'SUCCESS';
      });
      const devSnap = await get(ref(adminClient.db, `homes/home-demo-01/devices/${c.deviceId}`));
      expect(devSnap.val().reportedState.power).toBe(c.power);
      expect(devSnap.val().reportedState.feedbackMode).toBe('OPEN_LOOP');
    }
  });

  it('CMD-06 & Timeout Worker: transitions missing ACK to TIMEOUT independently of browser & deduplicates notification', async () => {
    gateway.setScenario('COMMAND_TIMEOUT');
    const sendCmd = httpsCallable<unknown, { ok: boolean; data: { commandId: string; ackDeadline: number } }>(
      adminClient.fn,
      'sendDeviceCommand'
    );
    const res = await sendCmd({
      deviceId: 'lamp-01',
      action: 'SET_POWER',
      power: 'ON',
      clientRequestId: `req-CMD-06-${Date.now()}`,
    });
    const { commandId, ackDeadline } = res.data.data;

    await waitFor(async () => {
      const snap = await get(ref(adminClient.db, `homes/home-demo-01/commands/${commandId}`));
      return snap.val()?.status === 'SENT';
    });

    // Run independent LocalTimeoutWorker past ackDeadline twice (verifies idempotency + dedup)
    const sweep1 = await worker.sweepOnce(ackDeadline + 100);
    expect(sweep1.swept).toContain(commandId);
    const sweep2 = await worker.sweepOnce(ackDeadline + 200);
    expect(sweep2.swept).not.toContain(commandId);

    const cmdSnap = await get(ref(adminClient.db, `homes/home-demo-01/commands/${commandId}`));
    expect(cmdSnap.val().status).toBe('TIMEOUT');

    const notifsSnap = await get(ref(adminClient.db, 'homes/home-demo-01/notifications/u-admin-01'));
    const matching = Object.values(
      (notifsSnap.val() ?? {}) as Record<string, { refId?: string }>
    ).filter((n) => n.refId === commandId);
    expect(matching.length).toBe(1);
    gateway.setScenario('NORMAL');
  });

  it('CMD-10, CMD-11, CMD-13, CMD-20: handles concurrent commands, duplicate ACK, out-of-order ACK, and rejects invalid ACKs', async () => {
    gateway.setScenario('NORMAL');
    const sendCmd = httpsCallable<
      { deviceId: string; action: 'SET_POWER'; power: 'ON' | 'OFF'; clientRequestId: string },
      { ok: boolean; data: { commandId: string; desiredVersion: number } }
    >(adminClient.fn, 'sendDeviceCommand');

    // CMD-10: Concurrent commands for the same device -> strictly monotonic desiredVersion
    const [r1, r2] = await Promise.all([
      sendCmd({ deviceId: 'lamp-01', action: 'SET_POWER', power: 'ON', clientRequestId: `req-c10a-${Date.now()}` }),
      sendCmd({ deviceId: 'lamp-01', action: 'SET_POWER', power: 'OFF', clientRequestId: `req-c10b-${Date.now()}` }),
    ]);
    expect(r1.data.data.desiredVersion).not.toBe(r2.data.data.desiredVersion);
    const latest =
      r1.data.data.desiredVersion > r2.data.data.desiredVersion ? r1.data.data : r2.data.data;
    const older =
      r1.data.data.desiredVersion < r2.data.data.desiredVersion ? r1.data.data : r2.data.data;

    await waitFor(async () => {
      const snap = await get(ref(adminClient.db, `homes/home-demo-01/commands/${latest.commandId}`));
      return snap.val()?.status === 'SUCCESS';
    });

    // CMD-11: Duplicate ACK on already-SUCCESS command is ignored safely
    const dupRes = await gateway.applyExecutionAck({
      homeId: 'home-demo-01',
      commandId: latest.commandId,
      deviceId: 'lamp-01',
      power: 'ON',
      desiredVersion: latest.desiredVersion,
      status: 'SUCCESS',
    });
    expect(dupRes.accepted).toBe(false);
    expect(dupRes.reason).toBe('DUPLICATE_ACK');

    // CMD-13 / CMD-20: Invalid ACKs (wrong home, unknown command, device mismatch, version mismatch) rejected
    const badHome = await gateway.applyExecutionAck({
      homeId: 'home-isolation-02',
      commandId: latest.commandId,
      deviceId: 'lamp-01',
      power: 'ON',
      desiredVersion: latest.desiredVersion,
      status: 'SUCCESS',
    });
    expect(badHome.accepted).toBe(false);

    const badDevice = await gateway.applyExecutionAck({
      homeId: 'home-demo-01',
      commandId: latest.commandId,
      deviceId: 'fan-01',
      power: 'ON',
      desiredVersion: latest.desiredVersion,
      status: 'SUCCESS',
    });
    expect(badDevice.accepted).toBe(false);

    const badVersion = await gateway.applyExecutionAck({
      homeId: 'home-demo-01',
      commandId: older.commandId,
      deviceId: 'lamp-01',
      power: 'ON',
      desiredVersion: older.desiredVersion + 999,
      status: 'SUCCESS',
    });
    expect(badVersion.accepted).toBe(false);
  });

  it('CMD-15..CMD-17: handles Gateway disconnect, restart with pending command, and reconnection without expired replay', async () => {
    // Stop gateway to simulate disconnect while command is issued
    await gateway.stop();
    const res = await httpsCallable<
      unknown,
      { ok: boolean; data: { commandId: string; expiresAt: number } }
    >(adminClient.fn, 'sendDeviceCommand')({
      deviceId: 'fan-01',
      action: 'SET_POWER',
      power: 'ON',
      clientRequestId: `req-c15-${Date.now()}`,
    });
    const { commandId, expiresAt } = res.data.data;

    // Expire command via independent Timeout Worker before gateway reconnects
    await worker.sweepOnce(expiresAt + 100);
    const expiredSnap = await get(ref(adminClient.db, `homes/home-demo-01/commands/${commandId}`));
    expect(expiredSnap.val().status).toBe('EXPIRED');

    // Restart gateway -> MUST NOT replay expired command
    await gateway.start();
    await new Promise((r) => setTimeout(r, 200));
    const afterRestartSnap = await get(
      ref(adminClient.db, `homes/home-demo-01/commands/${commandId}`)
    );
    expect(afterRestartSnap.val().status).toBe('EXPIRED');
  });

  it('Security: blocks nested biometric payloads & data:image URI, protects last ADMIN concurrently, and enforces live revocation', async () => {
    // Nested biometric payload & embedded data:image URI rejected
    await expect(
      httpsCallable(adminClient.fn, 'upsertAutomation')({
        name: 'Sneaky Bio',
        enabled: false,
        trigger: { type: 'MOTION_DETECTED', nested: [{ faceData: 'abc' }] },
        action: { type: 'NOTIFY', notifyTitleKey: 't' },
        priority: 50,
        cooldownSeconds: 300,
        manualOverrideSeconds: 600,
        offlinePolicy: 'GATEWAY',
      })
    ).rejects.toThrow(/forbidden/i);

    await expect(
      httpsCallable(adminClient.fn, 'requestFaceEnrollment')({
        displayName: 'data:image/jpeg;base64,/9j/4AAQ',
        consentConfirmed: true,
      })
    ).rejects.toThrow(/forbidden/i);

    // Concurrent last-ADMIN protection
    const [demoteRes, disableRes] = await Promise.allSettled([
      httpsCallable(adminClient.fn, 'upsertMember')({
        uid: 'u-admin-01',
        displayName: 'Admin',
        email: 'admin@smarthome.test',
        role: 'MEMBER',
      }),
      httpsCallable(adminClient.fn, 'toggleMemberStatus')({ uid: 'u-admin-01' }),
    ]);
    expect(demoteRes.status).toBe('rejected');
    expect(disableRes.status).toBe('rejected');

    // Live account deactivation revokes member access immediately
    await httpsCallable(adminClient.fn, 'toggleMemberStatus')({ uid: 'u-member-01' });
    await expect(
      httpsCallable(memberClient.fn, 'sendDeviceCommand')({
        deviceId: 'lamp-01',
        action: 'SET_POWER',
        power: 'ON',
        clientRequestId: `req-revoked-${Date.now()}`,
      })
    ).rejects.toThrow();
    await expect(get(ref(memberClient.db, 'homes/home-demo-01/devices'))).rejects.toThrow();

    // Re-activate member so subsequent suites keep clean state
    await httpsCallable(adminClient.fn, 'toggleMemberStatus')({ uid: 'u-member-01' });
  });

  it('Modules M04, M09, M12: verifies telemetry ingestion, automation persistence, and home settings persistence', async () => {
    await gateway.publishSensorTelemetry({
      tempC: 28.9,
      humidityPct: 58.5,
      motion: 'MOTION',
      quality: 'VALID',
    });
    const tempSnap = await get(ref(adminClient.db, 'homes/home-demo-01/sensors/sensor-temp-01'));
    expect(tempSnap.val().reading.value).toBe(28.9);

    const autoRes = await httpsCallable<unknown, { ok: boolean; data: { ruleId: string } }>(
      adminClient.fn,
      'upsertAutomation'
    )({
      name: 'Cool Down Rule',
      enabled: true,
      trigger: { type: 'TEMPERATURE_ABOVE', sensorId: 'sensor-temp-01', threshold: 29 },
      action: { type: 'DEVICE_COMMAND', deviceId: 'fan-01', power: 'ON' },
      priority: 60,
      cooldownSeconds: 120,
      manualOverrideSeconds: 300,
      offlinePolicy: 'GATEWAY',
    });
    expect(autoRes.data.ok).toBe(true);
    await httpsCallable(adminClient.fn, 'deleteAutomation')({ ruleId: autoRes.data.data.ruleId });

    const setRes = await httpsCallable<unknown, { ok: boolean; data: { settings: { staleSeconds: number } } }>(
      adminClient.fn,
      'updateHomeSettings'
    )({ staleSeconds: 45 });
    expect(setRes.data.data.settings.staleSeconds).toBe(45);

    // Restore default 30s
    await httpsCallable(adminClient.fn, 'updateHomeSettings')({ staleSeconds: 30 });
  });
});
