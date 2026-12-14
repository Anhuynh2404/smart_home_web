# PHASE 3.1 COMMAND LIFECYCLE VERIFICATION (`CMD-01` .. `CMD-20`)

**Spec Parameters Verified (`ADR-016`, `API_CONTRACT.md`):**
- `issuedAt`: server timestamp at `sendDeviceCommand` acceptance
- `expiresAt = issuedAt + 15000 ms` (`commandTtlMs = 15000`)
- `ackDeadline = issuedAt + 10000 ms` (`ackDeadlineMs = 10000`, strictly `≤ commandTtlMs`)
- Approved states: `PENDING`, `SENT`, `SUCCESS`, `FAILED`, `TIMEOUT`, `EXPIRED`

---

## 1. Mandatory 20-Scenario Verification Matrix

| Scenario | Description | Test Suite | Actual Result | Status |
|---|---|---|---|---|
| `CMD-01` | Lamp ON success (`OPEN_LOOP`) | `phase3_1_verification.test.ts` | `PENDING -> SENT -> SUCCESS`, `reportedState.power = 'ON'` | **PASS** |
| `CMD-02` | Lamp OFF success (`OPEN_LOOP`) | `phase3_1_verification.test.ts` | `PENDING -> SENT -> SUCCESS`, `reportedState.power = 'OFF'` | **PASS** |
| `CMD-03` | Fan ON success (`OPEN_LOOP`) | `phase3_1_verification.test.ts` | `PENDING -> SENT -> SUCCESS`, `reportedState.power = 'ON'` | **PASS** |
| `CMD-04` | Fan OFF success (`OPEN_LOOP`) | `phase3_1_verification.test.ts` | `PENDING -> SENT -> SUCCESS`, `reportedState.power = 'OFF'` | **PASS** |
| `CMD-05` | Gateway execution failure (`HW_FAULT`) | `backend.integration.test.ts` | `SENT -> FAILED`, `pendingCommandId` cleared, `reportedState` unchanged | **PASS** |
| `CMD-06` | Missing execution ACK -> Timeout Worker | `phase3_1_verification.test.ts` | Independent `LocalTimeoutWorker` marks `TIMEOUT` without browser; 1 deduplicated `COMMAND_FAILED` notification | **PASS** |
| `CMD-07` | Command expiration before dispatch | `backend.integration.test.ts` | Gateway marks `EXPIRED` (`EXPIRED_AT_NODE`); `reportedState` unchanged | **PASS** |
| `CMD-08` | Duplicate request with same `clientRequestId` | `backend.integration.test.ts` | Returns original `commandId` idempotently | **PASS** |
| `CMD-09` | Same `clientRequestId` with conflicting payload | `backend.integration.test.ts` | Rejected with `IDEMPOTENCY_CONFLICT` | **PASS** |
| `CMD-10` | Concurrent commands for same device | `phase3_1_verification.test.ts` | RTDB transaction assigns strictly distinct monotonic `desiredVersion` values | **PASS** |
| `CMD-11` | Duplicate execution acknowledgement | `phase3_1_verification.test.ts` | `applyExecutionAck` returns `DUPLICATE_ACK`; logs `DUPLICATE_ACK_IGNORED`, no side effects | **PASS** |
| `CMD-12` | Late ACK after `TIMEOUT` | `backend.integration.test.ts` | Command stays immutable `TIMEOUT`; `reportedState` reconciled; logs `LATE_ACK` | **PASS** |
| `CMD-13` | Out-of-order ACK (`desiredVersion < ackVersion`) | `phase3_1_verification.test.ts` | Rejected (`OUT_OF_ORDER_ACK`); newer `reportedState` preserved | **PASS** |
| `CMD-14` | ESP32 offline before request (`ADR-017`) | `backend.integration.test.ts` | Fail-fast `DEVICE_OFFLINE` before creating command | **PASS** |
| `CMD-15` | Gateway disconnection during command execution | `phase3_1_verification.test.ts` | Command remains pending until expired by `LocalTimeoutWorker` | **PASS** |
| `CMD-16` | Gateway restart with pending/expired commands | `phase3_1_verification.test.ts` | Restarting `MockIotGateway` does not duplicate or resurrect terminal commands | **PASS** |
| `CMD-17` | Reconnection without expired command replay (`ADR-017`) | `phase3_1_verification.test.ts` | Expired command remains `EXPIRED` after Gateway reconnects | **PASS** |
| `CMD-18` | Unauthorized command request (`VIEWER`, `DISABLED`) | `backend.integration.test.ts`, `phase3_1_verification.test.ts` | Rejected (`FORBIDDEN_ROLE` / `MEMBER_DISABLED`) + `DENIED` audit log | **PASS** |
| `CMD-19` | Unsupported door command (`door-01`) | `backend.integration.test.ts` | Rejected (`REMOTE_DOOR_UNLOCK_PROHIBITED`) + `DENIED` audit log | **PASS** |
| `CMD-20` | Invalid Gateway ACK (wrong home/device/version) | `phase3_1_verification.test.ts` | Rejected (`HOME_MISMATCH`, `DEVICE_MISMATCH`, `VERSION_MISMATCH`); `reportedState` unchanged | **PASS** |

---

## 2. Timeout Worker Architecture & Limitations

- **Authoritative Local Worker:** `tools/emulator/timeoutWorker.ts` (`LocalTimeoutWorker`) runs independently of any open browser tab, using server-authoritative clock checks and idempotent terminal state checks + `refId`-based notification deduplication.
- **Cloud Functions Callable Backup:** `sweepExpiredCommands` in `functions/src/index.ts` now uses an atomic RTDB `.transaction()` guard so a concurrent Gateway ACK and sweep never overwrite each other.
- **Limitation (Documented):** Scheduled Cloud Functions (`onSchedule` / Cloud Scheduler) are intentionally omitted in Phase 3 because Blaze billing and cloud resources are unauthorized (`ADR-002`).
