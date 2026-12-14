# Verification Debt Register (Carried into Pre-Phase-3 Gate)

All items below must be resolved **before Phase 3 (Firebase Backend Integration)** begins.

## 1. Carried-Forward Phase 1 Verification Debt (Under Limited Waiver)
| Debt ID | Origin | Description | Target Resolution |
|---|---|---|---|
| `DEBT-01` | `G1-AC-008`, `G1-AC-020`, `DEF-P1-005` | Complete Playwright E2E execution across all 15 routes + Phase 2 interactive flows (`FLOW-01`..`FLOW-07`) using `vite preview --outDir dist-demo` | Dedicated pre-Phase-3 E2E pass |
| `DEBT-02` | `G1-AC-021` | Capture missing Phase 1 screenshots (`04-tablet-overview.png`, `07-mobile-drawer.png`) plus Phase 2 screenshots for all 12 modules and verify `DEF-P1-004` visually | Dedicated pre-Phase-3 visual verification pass |
| `DEBT-03` | `npm audit` (Phase 1) | 9 reported vulnerabilities (5 moderate, 2 high, 2 critical) from `npm install` output — transitive dev/tooling packages (e.g. `esbuild`/bundler/linter chain). **Action:** Inspect `npm audit` advisory details and apply only non-breaking targeted overrides/upgrades without running `npm audit fix --force`. | Pre-Phase-3 security hygiene check |
| `DEBT-04` | Phase 0 `ISSUE-06` | Install JDK ≥ 11 (21 recommended) and verify `firebase-tools` outside sandbox so Firebase Emulator Suite can execute Phase 3 rules & function tests | Required before Phase 3 start |

## 2. Targeted Pre-Phase-3 E2E & Visual Verification Plan
1. Build demo artifact: `npm run build:demo`.
2. Execute `npm run test:e2e` against `dist-demo` (`playwright.config.ts` already configured for `vite preview --outDir dist-demo --port 4173`).
3. Verify: all 15 routes + 404, 6 responsive viewports (`360×800`..`1920×1080`), Light/Dark & VI/EN persistence, `FLOW-01`..`FLOW-07`, and capture remaining screenshots under `reports/phase-2/evidence/`.
4. Close `DEF-P1-004` and `DEF-P1-005` only after passing E2E & visual inspection logs are recorded.
