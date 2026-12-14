# FIREBASE LOCAL EMULATOR SETUP GUIDE (`V0.4-dev`)

> **IMPORTANT (`ADR-002`, `ADR-019`):** Phase 3 runs strictly against **Firebase Local Emulator Suite** (`projectId: demo-smart-home-iot`). Do **NOT** deploy to Firebase Cloud or enable Blaze billing.

---

## 1. Verified Prerequisites

- **Node.js:** `v24.21.0` (npm `11.19.0`)
- **Java JDK:** Temurin OpenJDK `21.0.13.1 LTS` (`JAVA_HOME` configured)
- **Firebase CLI:** `firebase-tools@15.37.0`

## 2. Install Dependencies

```powershell
npm ci
npm --prefix functions ci
npm run functions:build
```

## 3. Run Locally Against Firebase Emulators

1. **Terminal 1 — Start Local Emulators (Auth `9099`, RTDB `9000`, Functions `5001`, UI `4000`):**
   ```powershell
   npm run emulators:start
   ```
2. **Terminal 2 — Seed Accounts & Initial Home Data:**
   ```powershell
   npm run seed:emulator
   ```
3. **Terminal 3 — Start Mock IoT Gateway (Simulated ESP32-C3 + Pi 3B + FaceService):**
   ```powershell
   npm run gateway:mock
   ```
4. **Terminal 4 — Start Website in Emulator Mode:**
   Copy `.env.emulator.example` to `.env.emulator` (git-ignored) and run:
   ```powershell
   npm run dev:emulator
   ```

## 4. Seeded Local Accounts (`demo-smart-home-iot` ONLY)

| Role / State | Email | Password | Home |
|---|---|---|---|
| `ADMIN` (`ACTIVE`) | `admin@smarthome.test` | `AdminPass123!` | `home-demo-01` |
| `MEMBER` (`ACTIVE`) | `member@smarthome.test` | `MemberPass123!` | `home-demo-01` |
| `VIEWER` (`ACTIVE`) | `viewer@smarthome.test` | `ViewerPass123!` | `home-demo-01` |
| `MEMBER` (`DISABLED`) | `disabled@smarthome.test` | `DisabledPass123!` | `home-demo-01` |
| Orphan (No Home) | `orphan@smarthome.test` | `OrphanPass123!` | *(none)* |
| Cross-Home `ADMIN` | `otherhome@smarthome.test` | `OtherHome123!` | `home-isolation-02` |

## 5. Run Automated Test Suites

```powershell
# Unit, component & contract tests (no emulator needed)
npm run test

# RTDB Security Rules + Backend Integration tests (auto-starts & stops emulators)
npm run emulators:test

# Playwright Cross-Session Realtime Sync E2E (requires dist-emulator build + running/exec emulators)
firebase emulators:exec --project demo-smart-home-iot --only auth,database,functions "npm run test:e2e:emulator"

# Demo mode Playwright E2E regression
npm run test:e2e
```
