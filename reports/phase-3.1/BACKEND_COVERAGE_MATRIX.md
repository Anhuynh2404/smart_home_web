# PHASE 3.1 BACKEND & MODULE COVERAGE MATRIX (`V0.4.1-dev`)

## 1. API & Gateway Operation Coverage (`docs/API_CONTRACT.md`)

| Op ID | Implementation | Auth & RBAC | Validation / Audit / Idempotency | Classification |
|---|---|---|---|---|
| `OP-AUTH-001` | `getMySession` (Callable v2) | Auth + re-read `members/{uid}` (`ACTIVE`) | Syncs custom claims + `lastLoginAt` | **IMPLEMENTED AND VERIFIED** |
| `OP-AUTH-002` | `revokeMySessions` (Callable v2) | Auth + `ACTIVE` member | `revokeRefreshTokens` + `auditLogs` | **IMPLEMENTED BUT NOT FULLY VERIFIED** *(compiled/loaded; token revocation verified via `toggleMemberStatus`)* |
| `OP-AUTH-003` | Firebase Auth SDK (`signIn`, `signOut`, `sendPasswordResetEmail`) | Auth Emulator | Error handling & session cleanup verified | **IMPLEMENTED AND VERIFIED** |
| `OP-DEV-001..002` | RTDB `onValue` (`homes/{id}/devices`) | RTDB Rules (`ACTIVE` member) | Read-only for clients | **AUTHORIZED RTDB OPERATION** |
| `OP-SEN-001..002` | RTDB `onValue` (`sensors`, `telemetryHistory/hourly`) | RTDB Rules (`ACTIVE` member) | Read-only for clients | **AUTHORIZED RTDB OPERATION** |
| `OP-CMD-001` | `sendDeviceCommand` (Callable v2) | `ADMIN`, `MEMBER` | Allowlist, bio check, door block, offline fail-fast, atomic `desiredVersion`, `clientRequestId` idempotency, `auditLogs` | **IMPLEMENTED AND VERIFIED** |
| `OP-CMD-002` | RTDB `onValue` (`commands`) | `ADMIN` all / `MEMBER` own / `VIEWER` denied | Read-only for clients | **AUTHORIZED RTDB OPERATION** |
| `OP-CMD-003` | `sweepExpiredCommands` (Callable) + `LocalTimeoutWorker` | `ADMIN`/`MEMBER` or local worker | Transactional terminal guard + notification deduplication | **IMPLEMENTED AND VERIFIED** |
| `OP-ACC-001..002` | RTDB `onValue` (`accessEvents`) | `ADMIN`, `MEMBER` (`VIEWER` denied) | Append-only, bio-key blocked | **AUTHORIZED RTDB OPERATION** |
| `OP-FACE-001` | RTDB `onValue` (`faceUsers`, `faceRequests`) | `ADMIN` full / `MEMBER` `faceUsers` | Metadata-only, bio-key blocked | **AUTHORIZED RTDB OPERATION** |
| `OP-FACE-002` | `requestFaceEnrollment` (Callable v2) | `ADMIN` only | Consent check, bio/data-URI block, `auditLogs` | **IMPLEMENTED AND VERIFIED** |
| `OP-FACE-003` | `requestFaceActivation` (Callable v2) | `ADMIN` only | Allowlist + `auditLogs` | **IMPLEMENTED AND VERIFIED** |
| `OP-FACE-004` | `requestFaceDeletion` (Callable v2) | `ADMIN` only | `confirmName` match + Gateway confirm + `auditLogs` | **IMPLEMENTED AND VERIFIED** |
| `OP-FACE-005` | `cancelFaceRequest` (Callable v2) | `ADMIN` only | Terminal state check + `auditLogs` | **IMPLEMENTED BUT NOT FULLY VERIFIED** *(compiled/loaded; E2E cancel flow deferred)* |
| `OP-NTF-001..002` | RTDB `onValue` + `SELF` update (`read`, `readAt`) | `SELF` (`ACTIVE` member) | Create/delete denied to clients | **AUTHORIZED RTDB OPERATION** |
| `OP-AUTO-001..004` | RTDB `automation` + `upsertAutomation` / `deleteAutomation` | Read `ADMIN`/`MEMBER`; Write `ADMIN` | Door action blocked, nested bio blocked, `auditLogs` | **IMPLEMENTED AND VERIFIED** |
| `OP-DIAG-001` | RTDB `onValue` (`system/*`) | `ACTIVE` member | Simulated Pi/ESP32 diagnostics | **AUTHORIZED RTDB OPERATION** |
| `OP-USER-001..004` | `listHomeMembers`, `upsertMember`, `toggleMemberStatus` | `ADMIN` only | Last-ADMIN transaction guard, token revocation, `auditLogs` | **IMPLEMENTED AND VERIFIED** |
| `OP-AUD-001` | RTDB `onValue` (`auditLogs`) | `ADMIN` only | Client write strictly denied | **AUTHORIZED RTDB OPERATION** |
| `OP-LOG-001` | RTDB `onValue` (`systemEvents`) | `ADMIN` only | Client write strictly denied | **AUTHORIZED RTDB OPERATION** |
| `OP-SET-001` | `updateHomeSettings` (Callable v2) | `ADMIN` only | Range validation (`ackDeadlineMs <= commandTtlMs`), `auditLogs` | **IMPLEMENTED AND VERIFIED** |
| `OP-GW-001..003` | `tools/mock-gateway/index.ts` | Local Emulator Admin SDK (test harness) | Production `ADR-010` custom token deferred to Phase 4 | **SIMULATOR ONLY** |

---

## 2. Website 12-Module Emulator Coverage (`M01` .. `M12`)

| Module | Active Provider (Emulator) | Backend Source / Callables | Verified Workflow & Evidence | Deferred |
|---|---|---|---|---|
| `M01` Authentication | `FirebaseDataProvider` (`AuthController`) | Auth Emulator + `getMySession` | Login, invalid creds, `DISABLED`/`orphan` block, logout cleanup (`emulator_sync.spec.ts`) | Real SMTP reset delivery |
| `M02` Overview | `FirebaseDataProvider` | `devices`, `sensors`, `system`, `notifications` | Realtime KPI, device controls, sensor update (`31.2°C`), unread count (`emulator-overview-desktop.png`, `emulator-telemetry-realtime.png`) | Real camera streams |
| `M03` Device Management | `FirebaseDataProvider` | `devices`, `commands`, `sendDeviceCommand` | Lamp/Fan ON/OFF, `OPEN_LOOP` badge, cross-session sync (`emulator-devices-desktop.png`, `emulator-cross-session-sync.png`) | Physical ESP32 load |
| `M04` Environment | `FirebaseDataProvider` | `sensors`, `telemetryHistory/hourly` | Gateway `publishSensorTelemetry` realtime ingestion, `VALID`/`INVALID`/`STALE` (`phase3_1_verification.test.ts`) | Real DHT22/PIR |
| `M05` Security Center | `FirebaseFaceServiceProvider` | `devices/door-01`, `accessEvents`, `system/faceService` | Recognition vs authorization separation, `door-01` `UNKNOWN` state (`seed.ts`, `database.rules.test.ts`) | Physical door sensor (`ADR-006`) |
| `M06` Face Management | `FirebaseFaceServiceProvider` | `faceUsers`, `faceRequests`, `requestFace*` | `ENROLL -> SET_ACTIVE -> DELETE` with Gateway confirm, bio payloads rejected (`backend.integration.test.ts`) | Real Pi `face-edge` (Phase 5) |
| `M07` Access History | `FirebaseFaceServiceProvider` | `accessEvents` (RTDB `ADMIN`/`MEMBER`) | RBAC read enforcement, append-only immutability (`database.rules.test.ts`) | — |
| `M08` User Management | `FirebaseDataProvider` | `listHomeMembers`, `upsertMember`, `toggleMemberStatus` | Role change, live deactivation revocation, concurrent last-ADMIN guard (`phase3_1_verification.test.ts`) | Email invite delivery |
| `M09` Automation | `FirebaseDataProvider` | `automation`, `upsertAutomation`, `deleteAutomation` | Rule persistence, door action blocked, nested bio blocked (`phase3_1_verification.test.ts`) | Gateway rule engine (Phase 7) |
| `M10` Notifications | `FirebaseDataProvider` | `notifications/{uid}` | Backend `COMMAND_FAILED` dedup, `SELF` read update (`CMD-06`, `emulator-notifications.png`) | FCM Web Push (`ADR-020`) |
| `M11` Diagnostics | `FirebaseDataProvider` | `system/*`, `.info/connected` | Emulator connection dot, simulated node/gateway status (`LOCAL EMULATOR · SIMULATED HARDWARE`) | Real Pi `vcgencmd` (Phase 4) |
| `M12` Logs & Settings | `FirebaseDataProvider` | `auditLogs`, `systemEvents`, `profile`, `updateHomeSettings` | `ADMIN`-only audit retrieval, settings persistence, protected field blocks (`phase3_1_verification.test.ts`) | Scheduled pruning (`ADR-015`) |
