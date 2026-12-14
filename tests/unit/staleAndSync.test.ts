import { describe, expect, it } from 'vitest';
import { evaluateStale, isStale } from '@/domain/services/staleData';
import { deriveSyncState } from '@/domain/services/stateSync';
import { canAccessRoute, hasCapability } from '@/domain/services/permissions';
import { MockDataProvider } from '@/data/mocks/MockDataProvider';
import { MockFaceServiceProvider } from '@/data/mocks/MockFaceServiceProvider';
import { createProviderBundle } from '@/data/providers/providerFactory';
import { buildMockDataset, MOCK_NOW_MS } from '@/data/mocks/scenarios';
import viCommon from '@/i18n/locales/vi/common.json';
import enCommon from '@/i18n/locales/en/common.json';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe('Stale Data Evaluation (TC-P1-UNIT-02)', () => {
  const now = MOCK_NOW_MS;

  it('handles fresh, exact boundary, and stale timestamps', () => {
    expect(isStale(now - 29_000, now, 30)).toBe(false);
    expect(isStale(now - 30_000, now, 30)).toBe(false);
    expect(isStale(now - 30_001, now, 30)).toBe(true);
  });

  it('handles missing, invalid, and future (>5m skew) timestamps', () => {
    expect(evaluateStale(undefined, now, { staleSeconds: 30 }).reason).toBe('MISSING_TIMESTAMP');
    expect(evaluateStale(0, now, { staleSeconds: 30 }).reason).toBe('INVALID_TIMESTAMP');
    expect(evaluateStale(Number.NaN, now, { staleSeconds: 30 }).reason).toBe('INVALID_TIMESTAMP');
    expect(evaluateStale(now + 400_000, now, { staleSeconds: 30 }).reason).toBe('FUTURE_TIMESTAMP');
  });
});

describe('State Synchronization & Open-Loop Honesty (TC-P1-UNIT-03)', () => {
  it('distinguishes SYNCED, PENDING, FAILED, UNKNOWN, and post-TIMEOUT reconciliation', () => {
    const normal = buildMockDataset('normal-online');
    const lamp = normal.devices[0]!;
    expect(deriveSyncState(lamp, normal.commands[0], MOCK_NOW_MS, 30)).toMatchObject({
      syncState: 'SYNCED',
      isOpenLoop: true,
      reconciledAfterTimeout: false,
    });

    const pending = buildMockDataset('command-pending');
    expect(
      deriveSyncState(pending.devices[0]!, pending.commands[0], MOCK_NOW_MS, 30).syncState
    ).toBe('PENDING');

    const timeout = buildMockDataset('command-timeout');
    expect(
      deriveSyncState(timeout.devices[0]!, timeout.commands[0], MOCK_NOW_MS, 30).syncState
    ).toBe('FAILED');

    const offline = buildMockDataset('device-offline');
    expect(
      deriveSyncState(offline.devices[0]!, offline.commands[0], MOCK_NOW_MS, 30).syncState
    ).toBe('UNKNOWN');

    // Post-TIMEOUT reconciliation: command stays TIMEOUT, reported matches desired
    const reconciledLamp = {
      ...timeout.devices[0]!,
      reportedState: {
        ...timeout.devices[0]!.reportedState,
        power: 'ON' as const,
        ackCommandId: timeout.commands[0]!.commandId,
        ackVersion: 12,
      },
    };
    expect(deriveSyncState(reconciledLamp, timeout.commands[0], MOCK_NOW_MS, 30)).toMatchObject({
      syncState: 'SYNCED',
      reconciledAfterTimeout: true,
    });
  });
});

describe('Role Permissions, Mock Providers, Production Guard & i18n Parity (TC-P1-UNIT-04)', () => {
  it('evaluates ADMIN, MEMBER, VIEWER UI capabilities per SECURITY_SPEC §4', () => {
    expect(hasCapability('ADMIN', 'MANAGE_FACES')).toBe(true);
    expect(hasCapability('MEMBER', 'CONTROL_DEVICES')).toBe(true);
    expect(hasCapability('MEMBER', 'MANAGE_USERS')).toBe(false);
    expect(hasCapability('VIEWER', 'CONTROL_DEVICES')).toBe(false);
    expect(canAccessRoute('VIEWER', '/users')).toBe(false);
    expect(canAccessRoute('VIEWER', '/security')).toBe(false);
    expect(canAccessRoute('ADMIN', '/users')).toBe(true);
  });

  it('refuses remote door unlock in MockDataProvider and enforces consent in MockFaceServiceProvider', async () => {
    const dp = new MockDataProvider('normal-online');
    await expect(
      dp.sendDeviceCommand({
        deviceId: 'door-01',
        power: 'ON',
        clientRequestId: '11111111-1111-4111-8111-111111111111',
      })
    ).rejects.toThrow('ACTION_FORBIDDEN_MVP');

    const fp = new MockFaceServiceProvider('normal-online');
    await expect(
      fp.requestEnrollment({ displayName: 'Test User', consentConfirmed: false })
    ).rejects.toThrow('CONSENT_REQUIRED');
  });

  it('never silently activates mock mode in production builds', () => {
    const prodBundle = createProviderBundle('mock', 'production');
    expect(prodBundle.dataProvider).toBeNull();
    expect(prodBundle.unavailableReason).toContain('MockDataProvider is strictly disabled');

    const demoBundle = createProviderBundle('mock', 'demo');
    expect(demoBundle.dataProvider?.isSimulated).toBe(true);
    expect(demoBundle.isDemoArtifact).toBe(true);
  });

  it('maintains 100% translation key parity between vi and en', () => {
    const viKeys = flattenKeys(viCommon as Record<string, unknown>);
    const enKeys = flattenKeys(enCommon as Record<string, unknown>);
    expect(viKeys).toEqual(enKeys);
  });
});
