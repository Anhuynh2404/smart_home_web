# PHASE 3 TEST REPORT (`V0.4-dev`)

**Date:** 2026-12-14  
**Environment:** Windows 11, Node `v24.21.0`, npm `11.19.0`, Temurin OpenJDK `21.0.13.1 LTS`, `firebase-tools@15.37.0`  
**Target:** Firebase Local Emulator Suite (`demo-smart-home-iot`: Auth `9099`, RTDB `9000`, Functions `5001`)

---

## 1. Test Execution Summary (All Real Runs — Zero Fabricated Data)

| Group | Suite / Command | Passed | Failed | Status | Evidence |
|---|---|---|---|---|---|
| Static Checks | `npm run typecheck` (`tsc --noEmit`) | 1/1 | 0 | **PASS** | EXIT 0 |
| Static Checks | `npm run lint` (`eslint .` incl. layer boundaries) | 1/1 | 0 | **PASS** | EXIT 0 (`0` errors, `0` warnings) |
| Functions Build | `npm --prefix functions run build` | 1/1 | 0 | **PASS** | EXIT 0 (`14` v2 callables compiled) |
| Regression Unit/Contract | `npm run test` (Vitest `5.1.2`) | 49/49 | 0 | **PASS** | 7/7 files (`commandStateMachine`, `staleAndSync`, `simulationEngine`, `schemas`, `providerDecoupling`, `components`, `appSmoke`) |
| Group B — RTDB Rules | `npm run test:rules` (`@firebase/rules-unit-testing`) | 6/6 | 0 | **PASS** | Deny-by-default, cross-home, RBAC matrix, anti-spoofing, SELF prefs, Gateway append-only + biometric block |
| Group A/C/D/E/G — Backend Integration | `npm run test:integration` (Auth + Functions + RTDB + Mock Gateway) | 8/8 | 0 | **PASS** | Auth/RBAC, last-ADMIN guard, door unlock block, 15s/10s command lifecycle, offline/expired/fail/late-ack, Face ENROLL/ACTIVE/DELETE + bio block, ADR-019 isolation, latency benchmark |
| Group F — Emulator E2E & Cross-Session Sync | `npm run test:e2e:emulator` (Playwright Chromium) | 3/3 | 0 | **PASS** | Auth login/error/banner, **2 independent browser sessions realtime sync**, VIEWER RBAC nav; screenshots in `reports/phase-3/evidence/` |
| Regression Demo E2E | `playwright test tests/e2e/phase2_verification.spec.ts` | 9/9 | 0 | **PASS** | All 15 routes, 7 flows, switch, negative cases, camera/demo, responsive, theme+locale |
| Build & Isolation | `npm run build`, `build:demo`, `build:emulator`, `VITE_DATA_PROVIDER=mock npm run build` | 4/4 | 0 | **PASS** | `BUILD_PROD=0`, `BUILD_DEMO=0`, `BUILD_EMU=0`, `MOCK_PROD_ISO_EXIT=1` |
| Security Audit | `npm audit` (root) / `npm --prefix functions audit` | Root 0 vuln / Functions 9 mod | — | **PASS (Root) / TRACKED (Functions)** | `reports/phase-3/evidence/npm-audit-*.json` (`DEF-P3-002`) |
| Hardware / Real Pi / MQTT | Phase 4–5 hardware tests | — | — | **BLOCKED (Out of Phase 3 Scope)** | Deferred to Phase 4/5 per `MASTER_SPEC.md` |

---

## 2. Measured Local Emulator Command Latency (`ADR-016`)

Recorded automatically to `reports/phase-3/evidence/latency-metrics.json` on `2026-12-14T07:59:40.020Z` (10 sequential `sendDeviceCommand` → `MockIotGateway (ackDelayMs=30)` → RTDB `SUCCESS` round trips):

- **Samples (ms):** `[121, 142, 135, 125, 124, 111, 110, 108, 110, 109]`
- **Min:** `108 ms`
- **Mean:** `120 ms`
- **Median:** `121 ms`
- **p95:** `142 ms` *(Target `ADR-016`: `≤ 3000 ms` — **PASS** under local emulator test conditions)*
- **Max:** `142 ms`

> **Caveat:** This measurement reflects Local Firebase Emulator Suite + `MockIotGateway` only. It is **NOT** physical ESP32-C3 / MQTT / Raspberry Pi latency.

---

## 3. Visual Evidence Captured (`reports/phase-3/evidence/`)

- `emulator-overview-desktop.png` — Authenticated `ADMIN` Overview Dashboard with `LOCAL EMULATOR · SIMULATED HARDWARE` badge
- `emulator-devices-desktop.png` — Authenticated Devices Control page backed by RTDB Emulator
- `emulator-cross-session-sync.png` — Independent `MEMBER` browser session reflecting `lamp-01` `ON` state in real time without page reload
- `latency-metrics.json`, `npm-audit-root.json`, `npm-audit-functions.json`
