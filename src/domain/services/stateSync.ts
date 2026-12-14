import type { CommandEntity, DeviceEntity } from '@/domain/entities';
import { isStale } from '@/domain/services/staleData';

export type SyncState = 'SYNCED' | 'PENDING' | 'FAILED' | 'UNKNOWN';

export interface SyncEvaluation {
  syncState: SyncState;
  isStaleData: boolean;
  isOpenLoop: boolean;
  reconciledAfterTimeout: boolean;
}

/**
 * Derives device sync state per DATABASE_SCHEMA.md §4 and API_CONTRACT.md §5.
 * Never treats desiredState as physical truth.
 */
export function deriveSyncState(
  device: DeviceEntity,
  latestCommand: CommandEntity | undefined,
  nowMs: number,
  staleSeconds: number
): SyncEvaluation {
  const isOpenLoop = device.reportedState.feedbackMode === 'OPEN_LOOP';
  const stale = isStale(device.lastSeen, nowMs, staleSeconds);

  if (device.connection !== 'ONLINE' || stale) {
    return {
      syncState: 'UNKNOWN',
      isStaleData: stale,
      isOpenLoop,
      reconciledAfterTimeout: false,
    };
  }

  // DOOR_LOCK has no controllable desired power state in MVP
  if (device.type === 'DOOR_LOCK') {
    const known =
      device.reportedState.lock !== 'UNKNOWN' &&
      device.reportedState.lock !== undefined &&
      device.reportedState.position !== 'UNKNOWN' &&
      device.reportedState.position !== undefined;
    return {
      syncState: known ? 'SYNCED' : 'UNKNOWN',
      isStaleData: false,
      isOpenLoop,
      reconciledAfterTimeout: false,
    };
  }

  if (device.reportedState.power === undefined || device.reportedState.power === 'UNKNOWN') {
    return {
      syncState: 'UNKNOWN',
      isStaleData: false,
      isOpenLoop,
      reconciledAfterTimeout: false,
    };
  }

  // Active in-flight command
  if (
    device.pendingCommandId &&
    latestCommand &&
    latestCommand.commandId === device.pendingCommandId &&
    (latestCommand.status === 'PENDING' || latestCommand.status === 'SENT')
  ) {
    return {
      syncState: 'PENDING',
      isStaleData: false,
      isOpenLoop,
      reconciledAfterTimeout: false,
    };
  }

  const desiredPower = device.desiredState?.power;
  const reportedPower = device.reportedState.power;

  // Post-TIMEOUT reconciliation: command stayed TIMEOUT (immutable), but reportedState later matched desiredState
  if (
    latestCommand &&
    latestCommand.status === 'TIMEOUT' &&
    desiredPower !== undefined &&
    reportedPower === desiredPower &&
    device.reportedState.ackCommandId === latestCommand.commandId
  ) {
    return {
      syncState: 'SYNCED',
      isStaleData: false,
      isOpenLoop,
      reconciledAfterTimeout: true,
    };
  }

  if (
    latestCommand &&
    (latestCommand.status === 'FAILED' ||
      latestCommand.status === 'TIMEOUT' ||
      latestCommand.status === 'EXPIRED') &&
    desiredPower !== undefined &&
    reportedPower !== desiredPower
  ) {
    return {
      syncState: 'FAILED',
      isStaleData: false,
      isOpenLoop,
      reconciledAfterTimeout: false,
    };
  }

  if (desiredPower === undefined || reportedPower === desiredPower) {
    return {
      syncState: 'SYNCED',
      isStaleData: false,
      isOpenLoop,
      reconciledAfterTimeout: false,
    };
  }

  return {
    syncState: 'PENDING',
    isStaleData: false,
    isOpenLoop,
    reconciledAfterTimeout: false,
  };
}
