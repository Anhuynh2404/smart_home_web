/**
 * Phase 4 Least-Privilege Gateway Auth Integration Tests (ADR-010, SEC-009, TC-038).
 * Tests OP-GW-003 (createGatewayProvisioningCode), OP-GW-001 (exchangeGatewayProvisioningCode),
 * OP-GW-002 (refreshGatewayToken), and revokeGatewayCredential against Firebase Local Emulator.
 * Kept separate from Phase 3 `tests/integration/backend.integration.test.ts`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, ref, set, type Database } from 'firebase/database';
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import { seedEmulator } from '../../tools/emulator/seed';

const PROJECT_ID = 'demo-smart-home-iot';
const DB_URL = 'http://127.0.0.1:9000?ns=demo-smart-home-iot-default-rtdb';
const FN_BASE = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1`;

interface Session {
  app: FirebaseApp;
  auth: Auth;
  db: Database;
  fn: Functions;
}

function makeClient(name: string): Session {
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

describe('Phase 4 Gateway Provisioning, Custom Token Auth & Revocation (ADR-010, TC-038)', () => {
  let adminClient: Session;
  let memberClient: Session;
  let gwClient: Session;

  beforeAll(async () => {
    await seedEmulator();
    adminClient = makeClient('gw-auth-admin');
    memberClient = makeClient('gw-auth-member');
    gwClient = makeClient('gw-auth-gateway');

    await signInWithEmailAndPassword(adminClient.auth, 'admin@smarthome.test', 'AdminPass123!');
    await signInWithEmailAndPassword(memberClient.auth, 'member@smarthome.test', 'MemberPass123!');
  }, 30_000);

  afterAll(async () => {
    await Promise.all(
      [adminClient, memberClient, gwClient].map(async (c) => {
        if (!c) return;
        await signOut(c.auth).catch(() => {});
        await deleteApp(c.app).catch(() => {});
      })
    );
  });

  it('enforces ADMIN-only provisioning, one-time code, least-privilege RTDB access, rotation, and revocation', async () => {
    const gatewayId = 'gw-mqtt-sim-01';

    // MEMBER cannot create provisioning code
    await expect(
      httpsCallable(memberClient.fn, 'createGatewayProvisioningCode')({ gatewayId })
    ).rejects.toThrow();

    // ADMIN creates one-time provisioning code (OP-GW-003)
    const codeRes = await httpsCallable<
      { gatewayId: string },
      { ok: boolean; data: { homeId: string; gatewayId: string; provisioningCode: string } }
    >(
      adminClient.fn,
      'createGatewayProvisioningCode'
    )({ gatewayId });
    expect(codeRes.data.ok).toBe(true);
    const { homeId, provisioningCode } = codeRes.data.data;

    // Exchange provisioning code (OP-GW-001)
    const exResp = await fetch(`${FN_BASE}/exchangeGatewayProvisioningCode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ homeId, gatewayId, provisioningCode }),
    });
    expect(exResp.status).toBe(200);
    const exJson = (await exResp.json()) as {
      ok: boolean;
      data: { customToken: string; refreshSecret: string; tokenVersion: number };
    };
    expect(exJson.ok).toBe(true);

    // Replaying one-time provisioning code must fail
    const replayResp = await fetch(`${FN_BASE}/exchangeGatewayProvisioningCode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ homeId, gatewayId, provisioningCode }),
    });
    expect(replayResp.status).toBe(403);

    // Sign in as gateway using Custom Token (no Admin SDK)
    await signInWithCustomToken(gwClient.auth, exJson.data.customToken);

    // Allowed write: devices/lamp-01/connection
    await expect(
      set(ref(gwClient.db, `homes/${homeId}/devices/lamp-01/connection`), 'ONLINE')
    ).resolves.toBeUndefined();

    // Denied reads: members & auditLogs
    await expect(get(ref(gwClient.db, `homes/${homeId}/members`))).rejects.toThrow();
    await expect(get(ref(gwClient.db, `homes/${homeId}/auditLogs`))).rejects.toThrow();

    // Rotate credentials (OP-GW-002)
    const refResp = await fetch(`${FN_BASE}/refreshGatewayToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        homeId,
        gatewayId,
        refreshSecret: exJson.data.refreshSecret,
      }),
    });
    expect(refResp.status).toBe(200);
    const refJson = (await refResp.json()) as {
      ok: boolean;
      data: { customToken: string; refreshSecret: string; tokenVersion: number };
    };
    expect(refJson.data.tokenVersion).toBe(exJson.data.tokenVersion + 1);

    // Old token (version 1) is now rejected by RTDB rules immediately
    await expect(
      set(ref(gwClient.db, `homes/${homeId}/devices/lamp-01/connection`), 'OFFLINE')
    ).rejects.toThrow();

    // Sign in with rotated token (version 2) -> works again
    await signInWithCustomToken(gwClient.auth, refJson.data.customToken);
    await expect(
      set(ref(gwClient.db, `homes/${homeId}/devices/lamp-01/connection`), 'ONLINE')
    ).resolves.toBeUndefined();

    // ADMIN revokes gateway credential -> writes and refresh immediately denied
    await httpsCallable(adminClient.fn, 'revokeGatewayCredential')({ gatewayId });
    await expect(
      set(ref(gwClient.db, `homes/${homeId}/devices/lamp-01/connection`), 'OFFLINE')
    ).rejects.toThrow();

    const postRevokeRefresh = await fetch(`${FN_BASE}/refreshGatewayToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        homeId,
        gatewayId,
        refreshSecret: refJson.data.refreshSecret,
      }),
    });
    expect(postRevokeRefresh.status).toBe(403);
  });
});
