import type {
  CommandEntity,
  CommandErrorCode,
  CommandStatus,
  DeviceReportedState,
  PowerState,
} from '@/domain/entities';

export const TERMINAL_COMMAND_STATES: ReadonlySet<CommandStatus> = new Set([
  'SUCCESS',
  'FAILED',
  'TIMEOUT',
  'EXPIRED',
]);

const ALLOWED_TRANSITIONS: Record<CommandStatus, ReadonlySet<CommandStatus>> = {
  PENDING: new Set(['SENT', 'FAILED', 'EXPIRED']),
  SENT: new Set(['SUCCESS', 'FAILED', 'TIMEOUT', 'EXPIRED']),
  SUCCESS: new Set(),
  FAILED: new Set(),
  TIMEOUT: new Set(),
  EXPIRED: new Set(),
};

export function isTerminalCommandState(status: CommandStatus): boolean {
  return TERMINAL_COMMAND_STATES.has(status);
}

export function canTransitionCommand(from: CommandStatus, to: CommandStatus): boolean {
  return ALLOWED_TRANSITIONS[from].has(to);
}

export interface TransitionResult {
  ok: boolean;
  command: CommandEntity;
  reason?: string;
}

/**
 * Transitions a command strictly according to API_CONTRACT.md §5.
 * Note: MQTT PUBACK only justifies PENDING -> SENT (transport ack),
 * NEVER SENT -> SUCCESS (which requires application-level device execution ack).
 */
export function transitionCommand(
  command: CommandEntity,
  nextStatus: CommandStatus,
  nowMs: number,
  options?: {
    errorCode?: CommandErrorCode;
    resultPower?: PowerState;
    isTransportPubackOnly?: boolean;
  }
): TransitionResult {
  if (isTerminalCommandState(command.status)) {
    return {
      ok: false,
      command,
      reason: `Terminal state ${command.status} is immutable.`,
    };
  }

  if (options?.isTransportPubackOnly && nextStatus === 'SUCCESS') {
    return {
      ok: false,
      command,
      reason: 'MQTT transport PUBACK cannot transition a command to execution SUCCESS.',
    };
  }

  if (!canTransitionCommand(command.status, nextStatus)) {
    return {
      ok: false,
      command,
      reason: `Invalid transition ${command.status} -> ${nextStatus}.`,
    };
  }

  const updated: CommandEntity = {
    ...command,
    status: nextStatus,
    updatedAt: nowMs,
    ...(nextStatus === 'SENT' ? { sentAt: nowMs } : {}),
    ...(nextStatus === 'SUCCESS' || nextStatus === 'FAILED' ? { ackedAt: nowMs } : {}),
    ...(options?.errorCode ? { errorCode: options.errorCode } : {}),
    ...(options?.resultPower ? { resultState: { power: options.resultPower } } : {}),
  };

  return { ok: true, command: updated };
}

/**
 * Evaluates time-based expiry and ack-deadline timeout deterministically using injected `nowMs`.
 */
export function evaluateCommandTiming(command: CommandEntity, nowMs: number): CommandEntity {
  if (isTerminalCommandState(command.status)) {
    return command;
  }
  if (nowMs >= command.expiresAt) {
    return transitionCommand(command, 'EXPIRED', nowMs).command;
  }
  if (command.status === 'SENT' && nowMs >= command.ackDeadline) {
    return transitionCommand(command, 'TIMEOUT', nowMs).command;
  }
  return command;
}

export interface DeviceExecutionAck {
  commandId: string;
  desiredVersion: number;
  result: 'OK' | 'REJECTED' | 'FAILED' | 'DUPLICATE';
  reportedPower?: PowerState;
  errorCode?: CommandErrorCode;
  receivedAtMs: number;
}

export interface AckReconciliationOutcome {
  command: CommandEntity;
  reportedState: DeviceReportedState;
  eventCode:
    | 'ACK_APPLIED'
    | 'DUPLICATE_IGNORED'
    | 'LATE_ACK_RECONCILED'
    | 'OUT_OF_ORDER_ACK_IGNORED';
}

/**
 * Reconciles a device execution ack with command status and device reportedState:
 * - Duplicate commandId already processed -> ignored (no double actuation).
 * - Out-of-order ack (desiredVersion < current ackVersion) -> logged & does NOT overwrite reportedState.
 * - Late ack after TIMEOUT -> command stays TIMEOUT (immutable), reportedState reconciles to truth.
 */
export function reconcileExecutionAck(
  command: CommandEntity,
  currentReportedState: DeviceReportedState,
  ack: DeviceExecutionAck,
  processedCommandIds: ReadonlySet<string>
): AckReconciliationOutcome {
  if (ack.result === 'DUPLICATE' || processedCommandIds.has(ack.commandId)) {
    return {
      command,
      reportedState: currentReportedState,
      eventCode: 'DUPLICATE_IGNORED',
    };
  }

  const currentAckVersion = currentReportedState.ackVersion ?? 0;
  if (ack.desiredVersion < currentAckVersion) {
    return {
      command,
      reportedState: currentReportedState,
      eventCode: 'OUT_OF_ORDER_ACK_IGNORED',
    };
  }

  const nextReported: DeviceReportedState = {
    ...currentReportedState,
    ...(ack.reportedPower ? { power: ack.reportedPower } : {}),
    ackCommandId: ack.commandId,
    ackVersion: ack.desiredVersion,
    reportedAt: ack.receivedAtMs,
  };

  // Late ack arriving after TIMEOUT: command remains TIMEOUT (immutable), reportedState reconciles
  if (command.status === 'TIMEOUT') {
    return {
      command,
      reportedState: nextReported,
      eventCode: 'LATE_ACK_RECONCILED',
    };
  }

  const targetStatus: CommandStatus = ack.result === 'OK' ? 'SUCCESS' : 'FAILED';
  const transitioned = transitionCommand(command, targetStatus, ack.receivedAtMs, {
    errorCode: ack.errorCode,
    resultPower: ack.reportedPower,
  });

  return {
    command: transitioned.command,
    reportedState: nextReported,
    eventCode: 'ACK_APPLIED',
  };
}
