# PHASE 3 REQUIREMENTS TRACEABILITY MATRIX (`V0.4-dev`)

| Requirement / ADR | Implementation Artifact | Verification Test / Evidence | Status |
|---|---|---|---|
| `ADR-002` (Emulator-only, no Blaze/cloud) | `firebase.json`, `.firebaserc`, `firebaseApp.ts`, `seed.ts`, `mock-gateway/index.ts` | `backend.integration.test.ts` (isolation guards) + `firebase emulators:exec` | **PASS** |
| `ADR-011` / `SEC-001` (Backend RBAC) | `functions/src/shared.ts` (`requireAuthAndRole`), `database.rules.json` | `database.rules.test.ts` + `backend.integration.test.ts` + `emulator_sync.spec.ts` | **PASS** |
| `ADR-016` (15s TTL / 10s ack / p95 ≤ 3s) | `functions/src/index.ts` (`sendDeviceCommand`, `sweepExpiredCommands`) | `backend.integration.test.ts` + `latency-metrics.json` (`p95 = 142 ms`) | **PASS (Local Emulator)** |
| `ADR-017` (Offline fail-fast, no expired replay, bounded buffer) | `sendDeviceCommand`, `tools/mock-gateway/index.ts` (`MAX_EVENT_BUFFER=50`) | `backend.integration.test.ts` (`ESP32_OFFLINE`, `EXPIRED_COMMAND`, `LATE_ACK`) | **PASS** |
| `ADR-019` (Environment isolation) | `firebaseApp.ts`, `providerFactory.ts`, `vite.config.ts` | `backend.integration.test.ts` + `MOCK_PROD_ISO_EXIT=1` | **PASS** |
| `SEC-002` (Deny-by-default RTDB rules) | `database.rules.json` | `database.rules.test.ts` (6/6 PASS) | **PASS** |
| `SEC-003` (State honesty: desired vs reported) | `FirebaseDataProvider.ts`, `sendDeviceCommand`, `database.rules.json` | `database.rules.test.ts` + `backend.integration.test.ts` + `emulator_sync.spec.ts` | **PASS** |
| `SEC-004` (Last-ADMIN protection & revocation) | `upsertMember`, `toggleMemberStatus`, `revokeMySessions` | `backend.integration.test.ts` (last-ADMIN guard) | **PASS** |
| `SEC-006` (Biometric exclusion) | `assertNoBiometricKeys` (`shared.ts`), `database.rules.json` `.validate` | `database.rules.test.ts` + `backend.integration.test.ts` | **PASS** |
| `SEC-007` / `SYS-FR-017` (No remote door unlock) | `sendDeviceCommand`, `upsertAutomation` (`door-01` / `DOOR_LOCK` blocked) | `backend.integration.test.ts` | **PASS** |
| `WEB-FR-001..033` (Realtime cross-session sync & Demo regression) | `FirebaseDataProvider.ts`, `FirebaseFaceServiceProvider.ts`, `AppContext.tsx`, `AppShell.tsx` | `emulator_sync.spec.ts` (3/3 PASS) + `phase2_verification.spec.ts` (9/9 PASS) + 49/49 Vitest | **PASS** |
| `SYS-FR-001..018` (Real ESP32/Pi/MQTT hardware) | Deferred per roadmap | Deferred to Phase 4 & Phase 5 | **BLOCKED (Out of Phase 3 Scope)** |
