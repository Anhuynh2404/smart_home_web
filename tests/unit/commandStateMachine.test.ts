import { describe, expect, it } from 'vitest';
import type { CommandEntity, DeviceReportedState } from '@/domain/entities';
import {
  canTransitionCommand,
  evaluateCommandTiming,
  isTerminalCommandState,
  reconcileExecutionAck,
  transitionCommand,
} from '@/domain/services/commandStateMachine';

const BASE_TIME = 1797235200000;

function makeCommand(overrides: Partial<CommandEntity> = {}): CommandEntity {
  return {
    commandId: '01JABCDEFGHJKMNPQRSTVWXY12',
    deviceId: 'lamp-01',
    action: 'SET_POWER',
    params: { power: 'ON' },
    status: 'PENDING',
    source: 'USER',
    issuedBy: 'u_admin_01',
    desiredVersion: 12,
    issuedAt: BASE_TIME,
    expiresAt: BASE_TIME + 15_000,
    ackDeadline: BASE_TIME + 10_000,
    updatedAt: BASE_TIME,
    schemaVersion: 1,
    ...overrides,
  };
}

describe('Command State Machine (TC-P1-UNIT-01)', () => {
  it('allows valid transitions PENDING -> SENT -> SUCCESS', () => {
    const cmd = makeCommand();
    expect(canTransitionCommand('PENDING', 'SENT')).toBe(true);
    const sent = transitionCommand(cmd, 'SENT', BASE_TIME + 400);
    expect(sent.ok).toBe(true);
    expect(sent.command.status).toBe('SENT');
    expect(sent.command.sentAt).toBe(BASE_TIME + 400);

    const success = transitionCommand(sent.command, 'SUCCESS', BASE_TIME + 900, {
      resultPower: 'ON',
    });
    expect(success.ok).toBe(true);
    expect(success.command.status).toBe('SUCCESS');
    expect(success.command.resultState?.power).toBe('ON');
  });

  it('rejects invalid transitions and enforces terminal state immutability', () => {
    const pending = makeCommand();
    expect(transitionCommand(pending, 'SUCCESS', BASE_TIME + 100).ok).toBe(false);
    expect(transitionCommand(pending, 'TIMEOUT', BASE_TIME + 100).ok).toBe(false);

    const done = makeCommand({ status: 'SUCCESS' });
    expect(isTerminalCommandState('SUCCESS')).toBe(true);
    expect(isTerminalCommandState('TIMEOUT')).toBe(true);
    expect(isTerminalCommandState('FAILED')).toBe(true);
    expect(isTerminalCommandState('EXPIRED')).toBe(true);
    expect(transitionCommand(done, 'PENDING', BASE_TIME + 500).ok).toBe(false);
  });

  it('refuses to treat MQTT transport PUBACK as execution SUCCESS', () => {
    const sent = makeCommand({ status: 'SENT' });
    const res = transitionCommand(sent, 'SUCCESS', BASE_TIME + 200, {
      isTransportPubackOnly: true,
    });
    expect(res.ok).toBe(false);
    expect(res.command.status).toBe('SENT');
  });

  it('classifies TIMEOUT at ackDeadline and EXPIRED at expiresAt', () => {
    const sent = makeCommand({ status: 'SENT' });
    expect(evaluateCommandTiming(sent, BASE_TIME + 9_999).status).toBe('SENT');
    expect(evaluateCommandTiming(sent, BASE_TIME + 10_000).status).toBe('TIMEOUT');

    const pending = makeCommand({ status: 'PENDING' });
    expect(evaluateCommandTiming(pending, BASE_TIME + 15_000).status).toBe('EXPIRED');
  });

  it('reconciles late ack after TIMEOUT without mutating TIMEOUT status', () => {
    const timedOut = makeCommand({ status: 'TIMEOUT' });
    const reported: DeviceReportedState = {
      power: 'OFF',
      ackVersion: 11,
      feedbackMode: 'OPEN_LOOP',
    };

    const outcome = reconcileExecutionAck(
      timedOut,
      reported,
      {
        commandId: timedOut.commandId,
        desiredVersion: 12,
        result: 'OK',
        reportedPower: 'ON',
        receivedAtMs: BASE_TIME + 12_000,
      },
      new Set()
    );

    expect(outcome.eventCode).toBe('LATE_ACK_RECONCILED');
    expect(outcome.command.status).toBe('TIMEOUT');
    expect(outcome.reportedState.power).toBe('ON');
    expect(outcome.reportedState.ackVersion).toBe(12);
  });

  it('rejects out-of-order acks and duplicate commandIds', () => {
    const sentOld = makeCommand({
      commandId: '01JABCDEFGHJKMNPQRSTVWXY11',
      status: 'SENT',
      desiredVersion: 11,
    });
    const reportedNewer: DeviceReportedState = {
      power: 'OFF',
      ackVersion: 12,
      feedbackMode: 'OPEN_LOOP',
    };

    const ooo = reconcileExecutionAck(
      sentOld,
      reportedNewer,
      {
        commandId: sentOld.commandId,
        desiredVersion: 11,
        result: 'OK',
        reportedPower: 'ON',
        receivedAtMs: BASE_TIME + 1500,
      },
      new Set()
    );
    expect(ooo.eventCode).toBe('OUT_OF_ORDER_ACK_IGNORED');
    expect(ooo.reportedState.power).toBe('OFF');
    expect(ooo.reportedState.ackVersion).toBe(12);

    const dup = reconcileExecutionAck(
      makeCommand({ status: 'SENT' }),
      reportedNewer,
      {
        commandId: '01JABCDEFGHJKMNPQRSTVWXY12',
        desiredVersion: 12,
        result: 'DUPLICATE',
        reportedPower: 'ON',
        receivedAtMs: BASE_TIME + 1600,
      },
      new Set(['01JABCDEFGHJKMNPQRSTVWXY12'])
    );
    expect(dup.eventCode).toBe('DUPLICATE_IGNORED');
  });
});
