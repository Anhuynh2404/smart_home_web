import * as fs from 'node:fs';
import * as os from 'node:os';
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
import {
  connectDatabaseEmulator,
  get,
  getDatabase,
  onValue,
  ref,
  type Database,
} from 'firebase/database';
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
  type Functions,
} from 'firebase/functions';
import { seedEmulator } from '../../tools/emulator/seed';
import { MockIotGateway } from '../../tools/mock-gateway';

const PROJECT_ID = 'demo-smart-home-iot';
const DB_URL = 'http://127.0.0.1:9000?ns=demo-smart-home-iot-default-rtdb';
const WARMUP_COUNT = 5;
const SAMPLE_COUNT = 100;

interface SampleRecord {
  index: number;
  deviceId: string;
  power: 'ON' | 'OFF';
  commandId: string;
  commandRequestMs: number;
  dispatchMs: number;
  executionAckMs: number;
  reconciliationMs: number;
  observerSyncMs: number;
  endToEndMs: number;
}

function statsOf(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = Number((sum / sorted.length).toFixed(2));
  const median = sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
  return {
    minMs: sorted[0] ?? 0,
    meanMs: mean,
    medianMs: median,
    p95Ms: p95,
    maxMs: sorted[sorted.length - 1] ?? 0,
  };
}

describe('Phase 3.1 Local Emulator 100-Sample Performance Benchmark (ADR-016)', () => {
  let adminApp: FirebaseApp;
  let observerApp: FirebaseApp;
  let adminAuth: Auth;
  let observerAuth: Auth;
  let adminDb: Database;
  let observerDb: Database;
  let adminFn: Functions;
  let gateway: MockIotGateway;

  beforeAll(async () => {
    await seedEmulator();
    const cfg = {
      apiKey: 'demo-emulator-api-key',
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      databaseURL: DB_URL,
    };
    adminApp = initializeApp(cfg, 'bench-admin');
    observerApp = initializeApp(cfg, 'bench-observer');
    adminAuth = getAuth(adminApp);
    observerAuth = getAuth(observerApp);
    adminDb = getDatabase(adminApp);
    observerDb = getDatabase(observerApp);
    adminFn = getFunctions(adminApp, 'us-central1');

    connectAuthEmulator(adminAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectAuthEmulator(observerAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(adminDb, '127.0.0.1', 9000);
    connectDatabaseEmulator(observerDb, '127.0.0.1', 9000);
    connectFunctionsEmulator(adminFn, '127.0.0.1', 5001);

    await signInWithEmailAndPassword(adminAuth, 'admin@smarthome.test', 'AdminPass123!');
    await signInWithEmailAndPassword(observerAuth, 'member@smarthome.test', 'MemberPass123!');

    gateway = new MockIotGateway({ ackDelayMs: 5, heartbeatIntervalMs: 60_000 });
    await gateway.start();
  }, 30_000);

  afterAll(async () => {
    await gateway?.stop();
    await signOut(adminAuth).catch(() => {});
    await signOut(observerAuth).catch(() => {});
    await deleteApp(adminApp).catch(() => {});
    await deleteApp(observerApp).catch(() => {});
  });

  it('measures 100 alternating lamp/fan commands with 6-stage latency breakdown', async () => {
    const sendCmd = httpsCallable<
      { deviceId: string; action: 'SET_POWER'; power: 'ON' | 'OFF'; clientRequestId: string },
      { ok: boolean; data: { commandId: string; issuedAt: number } }
    >(adminFn, 'sendDeviceCommand');

    const samples: SampleRecord[] = [];
    let errorCount = 0;
    let timeoutCount = 0;

    const runOne = async (idx: number, record: boolean) => {
      const deviceId = idx % 2 === 0 ? 'lamp-01' : 'fan-01';
      const power: 'ON' | 'OFF' = Math.floor(idx / 2) % 2 === 0 ? 'ON' : 'OFF';
      const tStart = Date.now();

      try {
        const res = await sendCmd({
          deviceId,
          action: 'SET_POWER',
          power,
          clientRequestId: `bench-${record ? 'm' : 'w'}-${idx}-${tStart}`,
        });
        const tReqDone = Date.now();
        const { commandId } = res.data.data;

        // Wait until independent observer receives the committed reportedState.ackCommandId
        const tObserved = await new Promise<number>((resolve, reject) => {
          const timer = setTimeout(() => {
            unsub();
            reject(new Error('OBSERVER_TIMEOUT'));
          }, 5000);
          const unsub = onValue(
            ref(observerDb, `homes/home-demo-01/devices/${deviceId}/reportedState`),
            (snap) => {
              const val = snap.val() as { ackCommandId?: string; reportedAt?: number } | null;
              if (val?.ackCommandId === commandId) {
                clearTimeout(timer);
                unsub();
                resolve(Date.now());
              }
            }
          );
        });

        if (record) {
          const [cmdSnap, devSnap] = await Promise.all([
            get(ref(adminDb, `homes/home-demo-01/commands/${commandId}`)),
            get(ref(adminDb, `homes/home-demo-01/devices/${deviceId}/reportedState`)),
          ]);
          const cmd = cmdSnap.val() as { issuedAt: number; sentAt?: number; ackedAt?: number };
          const rep = devSnap.val() as { reportedAt?: number };

          const sentAt = cmd.sentAt ?? cmd.issuedAt;
          const ackedAt = cmd.ackedAt ?? sentAt;
          const reportedAt = rep.reportedAt ?? ackedAt;

          samples.push({
            index: idx,
            deviceId,
            power,
            commandId,
            commandRequestMs: Math.max(0, tReqDone - tStart),
            dispatchMs: Math.max(0, sentAt - cmd.issuedAt),
            executionAckMs: Math.max(0, ackedAt - sentAt),
            reconciliationMs: Math.max(0, Math.abs(reportedAt - ackedAt)),
            observerSyncMs: Math.max(0, tObserved - reportedAt),
            endToEndMs: Math.max(0, tObserved - tStart),
          });
        }
      } catch (err) {
        if (err instanceof Error && err.message === 'OBSERVER_TIMEOUT') {
          timeoutCount++;
        } else {
          errorCount++;
        }
      }
    };

    // Warm-up phase (excluded from measured statistics)
    for (let w = 0; w < WARMUP_COUNT; w++) {
      await runOne(w, false);
    }

    // Measured 100-sample workload
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      await runOne(i, true);
    }

    const summary = {
      measuredAt: new Date().toISOString(),
      environment: {
        os: `${os.platform()} ${os.release()}`,
        cpu: os.cpus()[0]?.model ?? 'unknown',
        nodeVersion: process.version,
        firebaseTools: '15.37.0',
        projectId: PROJECT_ID,
        simulatorAckDelayMs: 5,
        clockPolicy: 'Single-host synchronized local process clock (Date.now() on localhost emulators)',
      },
      warmupSamples: WARMUP_COUNT,
      targetSampleCount: SAMPLE_COUNT,
      measuredSampleCount: samples.length,
      errorCount,
      timeoutCount,
      quantileMethod: 'nearest-rank (ceil(N * p) - 1)',
      adr016TargetP95Ms: 3000,
      note: 'Local Firebase Emulator Suite + MockIotGateway synthetic benchmark only; does NOT measure physical ESP32-C3 or MQTT hardware latency.',
      stages: {
        commandRequestLatency: statsOf(samples.map((s) => s.commandRequestMs)),
        dispatchLatency: statsOf(samples.map((s) => s.dispatchMs)),
        executionAckLatency: statsOf(samples.map((s) => s.executionAckMs)),
        backendReconciliationLatency: statsOf(samples.map((s) => s.reconciliationMs)),
        observerSyncLatency: statsOf(samples.map((s) => s.observerSyncMs)),
        endToEndSimulatedCommandLatency: statsOf(samples.map((s) => s.endToEndMs)),
      },
      samples,
    };

    const outDir = path.resolve(process.cwd(), 'reports', 'phase-3.1', 'evidence');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'benchmark-100.json'), JSON.stringify(summary, null, 2));

    expect(errorCount).toBe(0);
    expect(timeoutCount).toBe(0);
    expect(samples.length).toBe(SAMPLE_COUNT);
    expect(summary.stages.endToEndSimulatedCommandLatency.p95Ms).toBeLessThanOrEqual(3000);
  }, 120_000);
});
