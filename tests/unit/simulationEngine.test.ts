import { describe, expect, it, vi, afterEach } from 'vitest';
import { MockSimulationEngine } from '@/data/mocks/simulationEngine';
import { buildSafeCsv, sanitizeCsvCell } from '@/shared/utilities/csv';

describe('Phase 2 Shared MockSimulationEngine & Safe CSV Export (TC-P2-UNIT-01)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('executes FLOW-01 device control lifecycle (PENDING -> SENT -> SUCCESS) and updates reportedState', () => {
    vi.useFakeTimers();
    const engine = new MockSimulationEngine('NORMAL');
    engine.setSimulatedLatency(200);

    const cmd = engine.sendDeviceCommand({
      deviceId: 'fan-01',
      power: 'ON',
      clientRequestId: '11111111-1111-4111-8111-111111111111',
      actorRole: 'ADMIN',
    });
    expect(cmd.status).toBe('PENDING');

    vi.advanceTimersByTime(150);
    expect(engine.getSnapshot().commands[0]?.status).toBe('SENT');

    vi.advanceTimersByTime(250);
    const snap = engine.getSnapshot();
    expect(snap.commands[0]?.status).toBe('SUCCESS');
    expect(snap.devices.find((d) => d.deviceId === 'fan-01')?.reportedState.power).toBe('ON');
    engine.dispose();
  });

  it('enforces FLOW-07 offline rejection, FLOW-05 last-ADMIN protection, and door unlock prohibition', () => {
    const engine = new MockSimulationEngine('ESP32_OFFLINE');
    expect(() =>
      engine.sendDeviceCommand({
        deviceId: 'lamp-01',
        power: 'ON',
        clientRequestId: '22222222-2222-4222-8222-222222222222',
        actorRole: 'ADMIN',
      })
    ).toThrow('DEVICE_OFFLINE');

    engine.setScenario('NORMAL');
    expect(() =>
      engine.sendDeviceCommand({
        deviceId: 'door-01',
        power: 'ON',
        clientRequestId: '33333333-3333-4333-8333-333333333333',
        actorRole: 'ADMIN',
      })
    ).toThrow('ACTION_FORBIDDEN_MVP');

    expect(() =>
      engine.upsertSimulatedMember({
        uid: 'u_sim_admin',
        displayName: 'Nguyen An',
        email: 'admin.demo@smarthome.local',
        role: 'MEMBER',
        actorRole: 'ADMIN',
      })
    ).toThrow('LAST_ADMIN');

    expect(() =>
      engine.upsertAutomation(
        {
          name: 'Forbidden door unlock',
          enabled: false,
          trigger: { type: 'MOTION_DETECTED', sensorId: 'sensor-pir-01' },
          action: { type: 'DEVICE_COMMAND', deviceId: 'door-01', power: 'ON' },
          priority: 50,
          cooldownSeconds: 300,
          manualOverrideSeconds: 600,
          offlinePolicy: 'GATEWAY',
        },
        'ADMIN'
      )
    ).toThrow('ACTION_FORBIDDEN_MVP');

    engine.dispose();
  });

  it('synchronizes FLOW-03 recognition event to accessEvents and notifications unread count', () => {
    const engine = new MockSimulationEngine('NORMAL');
    const beforeUnread = engine.getSnapshot().notifications.filter((n) => !n.read).length;
    engine.triggerSimulatedRecognition(false);
    const afterSnap = engine.getSnapshot();
    expect(afterSnap.notifications.filter((n) => !n.read).length).toBe(beforeUnread + 1);
    expect(afterSnap.accessEvents[0]?.doorState.lock).toBe('UNKNOWN');
    expect(afterSnap.accessEvents[0]?.doorState.position).toBe('UNKNOWN');

    engine.markAllNotificationsRead();
    expect(engine.getSnapshot().notifications.filter((n) => !n.read).length).toBe(0);
    engine.dispose();
  });

  it('neutralizes spreadsheet formula injection in CSV exports', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe(
      '\'=CMD|""/C calc""!A0'.replace(/^'/, '"\'') + '"'
    );
    const csv = buildSafeCsv(['name', 'note'], [['=SUM(A1:A2)', '+1234']]);
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain("'+1234");
  });
});
