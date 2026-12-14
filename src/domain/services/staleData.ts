export interface StaleCheckOptions {
  /** Threshold in seconds (from homes.profile.settings.staleSeconds; never hardcoded silently). */
  staleSeconds: number;
  /** Maximum allowed positive clock skew in ms before flagging future timestamp (default 300_000 = 5 min per DB §5). */
  maxFutureSkewMs?: number;
}

export interface StaleEvaluation {
  isStale: boolean;
  reason: 'FRESH' | 'STALE' | 'MISSING_TIMESTAMP' | 'INVALID_TIMESTAMP' | 'FUTURE_TIMESTAMP';
  ageMs: number | null;
}

const DEFAULT_MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;

export function evaluateStale(
  lastSeenMs: number | null | undefined,
  nowMs: number,
  options: StaleCheckOptions
): StaleEvaluation {
  if (lastSeenMs === null || lastSeenMs === undefined) {
    return { isStale: true, reason: 'MISSING_TIMESTAMP', ageMs: null };
  }
  if (!Number.isFinite(lastSeenMs) || lastSeenMs <= 0 || !Number.isFinite(nowMs)) {
    return { isStale: true, reason: 'INVALID_TIMESTAMP', ageMs: null };
  }

  const maxFutureSkewMs = options.maxFutureSkewMs ?? DEFAULT_MAX_FUTURE_SKEW_MS;
  const ageMs = nowMs - lastSeenMs;

  if (ageMs < -maxFutureSkewMs) {
    return { isStale: true, reason: 'FUTURE_TIMESTAMP', ageMs };
  }

  const thresholdMs = options.staleSeconds * 1000;
  if (ageMs > thresholdMs) {
    return { isStale: true, reason: 'STALE', ageMs };
  }

  return { isStale: false, reason: 'FRESH', ageMs };
}

export function isStale(
  lastSeenMs: number | null | undefined,
  nowMs: number,
  staleSeconds: number
): boolean {
  return evaluateStale(lastSeenMs, nowMs, { staleSeconds }).isStale;
}
