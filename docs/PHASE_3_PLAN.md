# PHASE 3 IMPLEMENTATION PLAN — FIREBASE BACKEND INTEGRATION (`V0.4-dev`)

**Status:** `PROPOSED — AWAITING USER APPROVAL`  
**Target Version:** `V0.4-dev`  
**Scope:** Website + Local Firebase Emulator Suite (`Auth`, `RTDB`, `Cloud Functions`, `Security Rules`) — **NO Blaze activation, NO production deployment, NO real hardware/MQTT, NO Android**.

---

## 1. Mandatory Entry Prerequisites (Must Be Met Before Starting Phase 3)

1. **User Gate 2 / Phase 2.2 Sign-Off** on `V0.3.3-dev`.
2. **JDK 21+ & Firebase CLI (`DEBT-04`):** **RESOLVED / VERIFIED** on host (`Temurin JDK 21.0.13.1 LTS`, `javac 21.0.13.1`, `firebase-tools 15.37.0`).
3. **Security Hardening (`DEBT-03`):** **RESOLVED / CLOSED** in `V0.3.3-dev` (`0` critical, `0` high, `0` moderate vulnerabilities across full & prod audits).
4. **ADR Approvals:** `ADR-002` (emulator-first, no Blaze), `ADR-016`, `ADR-017`, `ADR-019`.

---

## 2. Approved Phase 3 Deliverables

1. **Firebase Project Config (Emulator-Only):** `firebase.json`, `.firebaserc` (demo project ID `demo-smarthome-iot`), `database.rules.json` (deny-by-default RBAC + biometric key denylist: rejects `image`, `photo`, `embedding`, `vector`, `template`, `faceData`).
2. **Cloud Functions (`functions/`):**
   - `sendDeviceCommand`: verifies Firebase Auth ID token + `ADMIN`/`MEMBER` role, validates JSON Schema, rejects `DOOR_LOCK` (`SYS-FR-017`), enforces offline fail-fast (`ADR-017`), generates ULID `commandId`, sets `ackDeadline` & `expiresAt` (`ADR-016`), writes `desiredState` + `commands/{commandId}` + `auditLogs`.
   - `requestFaceEnrollment`, `setFaceUserActive`, `requestFaceDeletion`: metadata + consent + RBAC only; strictly strips/rejects biometric blobs (`SEC-006`).
   - `manageMember` & `upsertAutomation`: backend-enforced RBAC, last-active-ADMIN protection, prohibits door automation actions.
3. **Frontend Providers (`src/data/firebase/`):**
   - Implement `FirebaseDataProvider` and `FirebaseFaceServiceProvider` conforming to `src/domain/contracts/providers.ts` **without rewriting any business page**.
   - Wire `providerFactory.ts` to instantiate Firebase providers when `VITE_DATA_PROVIDER=firebase` (connecting to local emulators when `VITE_FIREBASE_USE_EMULATORS=true`).
4. **Controlled Mock Hardware Gateway Script (Emulator-Only):** Local Node/TS emulator listener simulating ESP32/Pi acknowledgements against the RTDB Emulator so end-to-end command lifecycle can be tested without physical hardware.
5. **Automated Emulator Verification:**
   - RTDB Security Rules tests (`@firebase/rules-unit-testing`) verifying deny-by-default, role isolation (`ADMIN`/`MEMBER`/`VIEWER`), and biometric key rejection.
   - Cloud Functions unit/integration tests + Playwright E2E against Emulator Suite.

---

## 3. Phase 3 Acceptance Gate (Gate 3 Preview)

- All RTDB Security Rules tests PASS (including biometric key rejection & unauthorized write denial).
- All Cloud Functions enforce RBAC, idempotency, offline fail-fast, and door-unlock prohibition.
- Website operates cleanly against `FirebaseDataProvider` on local Emulator Suite with zero UI regressions.
- Zero secrets committed; zero paid cloud services enabled; zero production deployment.
