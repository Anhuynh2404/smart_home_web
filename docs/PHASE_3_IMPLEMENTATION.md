# PHASE 3 IMPLEMENTATION — FIREBASE BACKEND INTEGRATION (`V0.4-dev`)

**Branch:** `phase-3/firebase-backend-integration`  
**Rollback Baseline:** `e6bb283` (`main`, `V0.3.3-dev`)  
**Scope:** WEBSITE ONLY — Firebase Local Emulator Suite (`demo-smart-home-iot`). No Blaze billing, no cloud deployment, no real hardware/MQTT, no Android code.

---

## 1. Architecture Overview

Phase 3 replaces the mock-only execution path with a full local Firebase backend while preserving `MockDataProvider` in strict isolation (`ADR-019`, `ADR-021`):

```
Presentation Layer (12 Modules / 15 Pages — unchanged visual design)
  ↓ (consumes DataProvider, FaceServiceProvider, AuthController via AppContext)
Application Layer (AppContext, providerFactory)
  ├── DEMO Mode: MockDataProvider + MockFaceServiceProvider + DemoSimulationController
  └── FIREBASE_EMULATOR Mode: FirebaseDataProvider + FirebaseFaceServiceProvider
        ├── Firebase Auth Emulator (127.0.0.1:9099)
        ├── Firebase RTDB Emulator (127.0.0.1:9000, database.rules.json)
        └── Firebase Cloud Functions Emulator (127.0.0.1:5001, 14 v2 callables)
              ↑
      Mock IoT Gateway (tools/mock-gateway/index.ts — local emulator only)
```

---

## 2. Implemented Components

| Area | Files | Notes |
|---|---|---|
| Emulator Config | `firebase.json`, `.firebaserc`, `.env.example`, `.env.emulator.example` | `demo-smart-home-iot`, ports `9099`/`9000`/`5001`/`4000` bound to `127.0.0.1` |
| RTDB Security Rules | `database.rules.json` | Deny-by-default root, RBAC (`ADMIN`/`MEMBER`/`VIEWER`), cross-home isolation, gateway principal rules, global biometric key rejection, required `.indexOn` |
| Cloud Functions | `functions/src/shared.ts`, `functions/src/index.ts` | 14 TypeScript strict v2 callable functions covering Auth, Commands (`ADR-016` 15s TTL / 10s ackDeadline, `ADR-017` offline fail-fast), Face metadata (`SEC-006`), Automation, User/Member management (last-ADMIN transactional guard), Settings |
| Frontend Firebase Providers | `src/data/providers/firebase/firebaseApp.ts`, `FirebaseDataProvider.ts`, `FirebaseFaceServiceProvider.ts` | Strict `ADR-019` guard, connects emulators before first SDK call, full listener detach on logout/switch, zero silent fallback to Mock |
| Provider Decoupling | `src/domain/contracts/providers.ts`, `src/data/providers/providerFactory.ts`, `src/app/providers/AppContext.tsx` | `AuthController` / `AuthSessionState` kept in domain contracts; ESLint boundary preserved (`0` violations) |
| Seed & Mock Gateway | `tools/emulator/seed.ts`, `tools/emulator/adminClient.ts`, `tools/mock-gateway/index.ts` | 6 seeded accounts, 2 homes, 16 gateway scenarios, bounded event buffer (50), local-emulator-only safety guard |

---

## 3. Approved ADRs & Spec Alignment

- **`ADR-002` (APPROVED — Emulator only):** All backend services run exclusively on Firebase Local Emulator Suite; zero cloud resources or Blaze billing activated.
- **`ADR-016` (APPROVED):** Verified `docs/MASTER_SPEC.md` & `docs/API_CONTRACT.md` specify `commandTtlMs = 15000`, `ackDeadlineMs = 10000`, target `p95 <= 3000 ms`. (Note: `reports/phase-2.1/ADR_REVIEW.md` previously contained a typo citing `30s`; authoritative spec `15s/10s` was enforced.)
- **`ADR-017` (APPROVED):** `sendDeviceCommand` fails fast when gateway or device is `OFFLINE`; `MockIotGateway` refuses expired commands (`EXPIRED_AT_NODE`); bounded local event buffer (`50`).
- **`ADR-019` (APPROVED):** Explicit separation of `DEMO`, `FIREBASE_EMULATOR`, `DEV_CLOUD` (disabled), and `PRODUCTION` (disabled; refuses both mock and emulator endpoints).
- **Hard Security Rules Maintained:** No remote door unlock (`door-01` rejected in both `sendDeviceCommand` and `upsertAutomation`), no biometric images/embeddings (`image`, `photo`, `embedding`, `vector`, `template`, `faceData` rejected recursively in Functions and RTDB Rules).
