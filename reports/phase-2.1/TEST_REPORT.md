# CONSOLIDATED TEST REPORT — PHASE 2.1 (`V0.3.2-dev`)

**Date:** 2026-12-14  
**Version:** `V0.3.2-dev` (historical baseline: `V0.3.1-dev` 49/49 Vitest preserved separately)  
**Target Artifact for E2E:** `dist-demo` served by `npx vite preview --outDir dist-demo --port 4173 --host 127.0.0.1` (`workers: 1`)

---

## 1. Consolidated Command Execution Summary

| Command | Exit Code | Result | Details / Evidence |
|---|---:|---|---|
| `npm run typecheck` | `0` | **PASS** | `tsc --noEmit` — 0 errors |
| `npm run lint` | `0` | **PASS** | `eslint .` (incl. `no-restricted-imports`) — 0 errors, 0 warnings |
| `npm run format:check` | `0` | **PASS** | All matched `src/`, `tests/`, `contracts/` files pass Prettier |
| `npm run test` (Vitest) | `0` | **PASS** | **7/7 files, 49/49 tests passed**, 0 failed, 0 skipped (`11.18s`) |
| `npm run build` | `0` | **PASS** | Production bundle built (`9.64s`, `dist/assets/index-*.js` 271.71 kB gzip) |
| `npm run build:demo` | `0` | **PASS** | Demo artifact built (`9.47s`, `dist-demo/assets/index-*.js` 271.71 kB gzip) |
| `VITE_DATA_PROVIDER=mock npm run build` | `1` | **PASS (Refused)** | Explicitly refused with `[SECURITY] Production build refused because VITE_DATA_PROVIDER=mock` |
| `npx playwright test tests/e2e/phase2_verification.spec.ts --reporter=list` | `0` | **PASS** | **9/9 E2E tests passed**, 0 failed, 0 skipped (`40.3s`); JSON report at `reports/phase-2.1/evidence/playwright-results.json` |

---

## 2. Vitest Suite Breakdown (49/49 PASS)

| File | Tests | Passed | Scope |
|---|---:|---:|---|
| `tests/unit/commandStateMachine.test.ts` | 6 | 6 | `PENDING -> SENT -> SUCCESS`, immutability, PUBACK != SUCCESS, TIMEOUT/EXPIRED, late ack reconciliation, out-of-order & duplicate rejection |
| `tests/unit/simulationEngine.test.ts` | 4 | 4 | FLOW-01 lifecycle, FLOW-07 offline rejection, last-ADMIN guard, door unlock prohibition, FLOW-03 sync, CSV formula injection sanitization |
| `tests/unit/staleAndSync.test.ts` | 7 | 7 | Stale boundary/invalid/skew timestamps, `deriveSyncState`, RBAC capabilities, production mock isolation, `vi`/`en` i18n key parity |
| `tests/contracts/schemas.test.ts` | 25 | 25 | 16 JSON Schemas valid & negative fixture validation (incl. biometric key rejection & door schema block) |
| `tests/unit/providerDecoupling.test.tsx` | 1 | 1 | `TC-P2.1-ARCH-01`: `DevicesPage` works with custom non-mock `DataProvider` and `demoController=null` |
| `tests/component/components.test.tsx` | 5 | 5 | `StatusBadge` (11 states), `DeviceCard` (`desired` vs `reported` + `OPEN_LOOP`), `SensorCard` (invalid/stale), state views, `ConfirmDialog` typed confirm |
| `tests/component/appSmoke.test.tsx` | 1 | 1 | `TC-P2.1-SMOKE-01`: Full `AppProvider + AppRouter` render without hitting `ErrorBoundary` |

---

## 3. Playwright E2E Suite Breakdown (9/9 PASS — `V0.3.2-dev`)

- **Initial Run (before fixes):** `6 passed / 3 failed` — uncovered `DEF-P2.1-002` (`lamp-01` stuck `PENDING` on `ESP32_OFFLINE -> NORMAL`), `DEF-P2.1-003` (`main` horizontal overflow at `360px`/`375px`), and `VIEWER` sidebar hiding `/faces` test navigation.
- **Final Retest Run (after fixes):** **9/9 PASS (`40.3s`)** covering:
  - All 15 routes + 404 + invalid device ID + Back/Forward + active nav + RBAC + logout (0 console/page errors).
  - **7 Business Flows (`FLOW-01`..`FLOW-07`):** Device control (`SlidePowerSwitch` requested → pending → ack → reported + Logs ID match), Environmental monitoring + chart gap, Security rejected event → Access + Notification unread count, Face enrollment + failure + consent, RBAC + last-ADMIN protection + unauthorized denial, Automation simulate run, Offline recovery + safe CSV download.
  - **Negative Scenarios:** Command FAILED, TIMEOUT, LATE_ACK (preserves `TIMEOUT`), OUT_OF_ORDER_ACK, DUPLICATE_ACK, `SENSOR_STALE`, `SENSOR_INVALID`, `ENROLLMENT_FAILURE`, unauthorized deletion, last-ADMIN protection, prohibited door control, CSV formula injection.
  - **Visual & Accessibility Regression:** 7 viewports (`360×800`, `375×812`, `390×844`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`) × 7 pages — 0 horizontal overflow, Mobile Drawer, `h-dvh` scroll reachability, `DEMO` camera labels (0 `getUserMedia` calls), Light/Dark/System + `VI`/`EN` persistence.
  - **Evidence:** 36 screenshots in `reports/phase-2.1/evidence/v0.3.2-dev/` (including all 15 route screenshots in `routes/`).

---

## 4. Unexecuted / Blocked Tests (Out of Phase 2.1 Scope)

- **Firebase Emulator Rules & Functions Tests:** `BLOCKED` (Phase 3; JDK 21+ missing — `DEBT-04`).
- **MQTT / ESP32-C3 / Raspberry Pi 3B / `face-edge` Hardware Tests:** `BLOCKED` (Phases 4–5; external hardware & `DEP-01`/`DEP-02`).
