# ARCHITECTURE REVIEW — PHASE 2.1 (`V0.3.2-dev`)

**Date:** 2026-12-14  
**Scope:** Website Only (`smart_home_web`) — Provider Decoupling & Production Mock Isolation Verification  
**Baseline Commit:** `9427582` (`main`) + Phase 2.1 final verification updates

---

## 1. Layer Boundary & Decoupling Verification

| Check | Status | Evidence |
|---|---|---|
| Business pages consume only `DataProvider`, `FaceServiceProvider`, `AppDataSnapshot`, `FaceDataSnapshot` | **PASS** | `src/domain/contracts/providers.ts`, `src/app/providers/AppContext.tsx`, all 13 feature pages |
| `DemoSimulationController` isolated from production behavior (nullable `demoController`) | **PASS** | `AppContext.tsx`, `providerFactory.ts`, `tests/unit/providerDecoupling.test.tsx` (`TC-P2.1-ARCH-01`) |
| Domain layer independent of React, Firebase, and browser I/O | **PASS** | `src/domain/**` pure TypeScript only |
| Zero `@/data/mocks/*` or `firebase/*` imports in Presentation (`src/features/**`, `src/shared/**`, `src/app/**`) | **PASS** | Enforced by `eslint.config.js` (`no-restricted-imports`), `npm run lint` EXIT 0 |
| Subscription cleanup on provider unmount / demo reset | **PASS** | `MockDataProvider.subscribe`, `MockFaceServiceProvider.subscribe`, `MockSimulationEngine.dispose()` |
| Production Mock Isolation (`VITE_DATA_PROVIDER=mock` refused in production build & runtime) | **PASS** | `vite.config.ts` build guard + `providerFactory.ts` runtime guard (`TC-P1-UNIT-04`, `npm run build` refusal test) |

---

## 2. Provider Capability Matrix (12 Website Modules)

| Operation | Consuming Module(s) | Provider Interface | Mock Implementation | Planned Phase 3 Firebase Implementation | Contract Ref | Coupling Issue |
|---|---|---|---|---|---|---|
| Subscribe app snapshot (`home`, `user`, `devices`, `sensors`, `commands`, `diagnostics`, `telemetry`, `notifications`, `members`, `automations`, `logs`) | All 12 modules | `DataProvider.subscribe` | `MockDataProvider` (`MockSimulationEngine`) | `FirebaseDataProvider` (RTDB `onValue` listeners scoped to `homes/{homeId}`) | `DATABASE_SCHEMA.md` §3 | None |
| Send device power command (`LAMP`/`FAN` only; `DOOR_LOCK` refused) | Overview, Devices, Device Detail | `DataProvider.sendDeviceCommand` | `MockDataProvider` (`commandStateMachine`) | Callable Cloud Function `sendDeviceCommand` (RBAC + ULID + `expiresAt`) | `API_CONTRACT.md` §4.4 | None |
| Mark notification read / mark all read | Overview, Notifications | `DataProvider.markNotificationRead`, `markAllNotificationsRead` | `MockDataProvider` | RTDB update under `notifications/{homeId}/{id}/read` (Rules-enforced) | `API_CONTRACT.md` §4.10 | None |
| Upsert / delete automation rule | Automation | `DataProvider.upsertAutomation`, `deleteAutomation` | `MockDataProvider` | Callable Cloud Function `upsertAutomation` / `deleteAutomation` (forbids door actions) | `API_CONTRACT.md` §4.11 | None |
| Upsert member / toggle member status (last-ADMIN guard) | User Management | `DataProvider.upsertMember`, `toggleMemberStatus` | `MockDataProvider` | Callable Cloud Function `manageMember` (server-enforced `ADMIN` & last-ADMIN check) | `API_CONTRACT.md` §4.1 | None |
| Update user profile | Settings | `DataProvider.updateUserProfile` | `MockDataProvider` | Firebase Auth `updateProfile` + `users/{uid}` RTDB update | `API_CONTRACT.md` §4.1 | None |
| Subscribe face snapshot (`faceUsers`, `faceRequests`, `accessEvents`, `faceService`) | Overview, Security, Faces, Access History | `FaceServiceProvider.subscribe` | `MockFaceServiceProvider` | `FirebaseFaceServiceProvider` (RTDB metadata only — **never** images/embeddings) | `DATABASE_SCHEMA.md` §3.8–3.9 | None |
| Request face enrollment (consent required) | Face Management | `FaceServiceProvider.requestEnrollment` | `MockFaceServiceProvider` | Callable Cloud Function `requestFaceEnrollment` → Gateway queue → Pi confirmation | `API_CONTRACT.md` §4.7 | None |
| Activate / deactivate face user | Face Management | `FaceServiceProvider.requestActivation` | `MockFaceServiceProvider` | Callable Cloud Function `setFaceUserActive` → Pi confirmation | `API_CONTRACT.md` §4.8 | None |
| Request face deletion (typed confirm) | Face Management | `FaceServiceProvider.requestDeletion` | `MockFaceServiceProvider` | Callable Cloud Function `requestFaceDeletion` → Pi deletion confirmation | `API_CONTRACT.md` §4.9 | None |
| Demo-only scenario / latency / reset / fault triggers | Floating Dev Bar, Device Detail simulator, Security/Env/Auto demo buttons | `DemoSimulationController` (optional, `null` in prod) | `MockSimulationEngine` adapter | `null` (never instantiated in production or Firebase mode) | `ADR-021` | None |

---

## 3. Remaining Integration Limitations (Expected for Phase 2.1)

1. `FirebaseDataProvider` and `FirebaseFaceServiceProvider` are intentionally **not implemented** in Phase 2.1 (scheduled for Phase 3).
2. A successful `npm run build` proves production compilation and mock refusal, **not** that a live Firebase backend exists.
3. Hardware/MQTT/FaceService real integrations remain `BLOCKED` until Phases 4–5 (`DEP-01`, `DEP-02`).
