# REGRESSION TEST REPORT — PHASE 2.2 (`V0.3.3-dev`)

**Date:** 2026-12-14  
**Environment:** Node `v24.21.0`, npm `11.19.0`, Windows / PowerShell 5.1

---

## 1. Consolidated Command Results (Post-`npm ci`)

| Check | Command | Exit Code | Result | Details |
|---|---|---:|---|---|
| Clean Reproducible Install | `npm ci` | `0` | **PASS** | `added 422 packages, audited 423 packages in 15s, found 0 vulnerabilities` |
| TypeScript Strict Check | `npm run typecheck` | `0` | **PASS** | 0 errors |
| ESLint (incl. layer boundaries) | `npm run lint` | `0` | **PASS** | 0 errors, 0 warnings |
| Prettier Formatting | `npm run format:check` | `0` | **PASS** | All matched files formatted |
| Vitest 5.1.2 Suite | `npm run test` | `0` | **PASS** | **7/7 files, 49/49 tests passed**, 0 failed, 0 skipped (`17.21s`) |
| Production Build | `npm run build` | `0` | **PASS** | `12.51s`, `dist/assets/index-*.js` (`278.48 kB` gzip) |
| Demo Artifact Build | `npm run build:demo` | `0` | **PASS** | `13.46s`, `dist-demo/assets/index-*.js` (`278.48 kB` gzip) |
| Production Mock Isolation | `$env:VITE_DATA_PROVIDER='mock'; npm run build` | `1` | **PASS (Refused)** | Explicitly refused mock mode in production |
| Playwright E2E & Visual Regression | `npx playwright test tests/e2e/phase2_verification.spec.ts --reporter=list` | `0` | **PASS** | **9/9 scenarios passed** (`58.4s`), 36 fresh PNGs in `reports/phase-2.2/evidence/` |

---

## 2. Coverage Confirmation

- **7/7 Business Flows (`FLOW-01`..`FLOW-07`):** PASS.
- **Critical Negative Scenarios:** Command FAILED, TIMEOUT, EXPIRED, DUPLICATE_ACK, LATE_ACK, OUT_OF_ORDER_ACK, ESP32_OFFLINE, SENSOR_STALE, SENSOR_INVALID, ENROLLMENT_FAILURE, LAST_ADMIN protection, VIEWER rejection, Door read-only, CSV formula injection — ALL **PASS**.
- **Previously Closed Defects Retested:** `DEF-P1-004`, `DEF-P1-005`, `DEF-P2.1-002`, `DEF-P2.1-003`, `DEF-P2.1-004` — **0 regressions**.
- **Visual Regression:** Inspected fresh `reports/phase-2.2/evidence/` screenshots (`desktop-overview-light.png`, `locale-english.png`, plus all 7 viewports `360px`..`1920px` and 15 routes) — zero layout, typography, icon, chart, or localization regressions; all 36 historical `V0.3.2-dev` screenshots preserved untouched.
