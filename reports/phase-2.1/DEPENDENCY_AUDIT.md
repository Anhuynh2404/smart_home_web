# DEPENDENCY SECURITY AUDIT — PHASE 2.1 (`V0.3.2-dev`)

**Date:** 2026-12-14  
**Audit Evidence:**
- Historical baseline: `reports/phase-2.1/npm-audit-raw.json` (9 total: 2 critical, 2 high, 5 moderate)
- Fresh full audit (`npm audit --json`): `reports/phase-2.1/npm-audit-v0.3.2-full.json` (**9 total: 2 critical, 2 high, 5 moderate**)
- Fresh prod audit (`npm audit --omit=dev --json`): `reports/phase-2.1/npm-audit-v0.3.2-prod.json` (**3 total: 0 critical, 1 high, 2 moderate**)

---

## 1. Advisory Inventory & Reachability Analysis

| Package | Installed | Advisory ID(s) | Severity | Vulnerable Range | Path / Direct? | Usage | Reachability in `smart_home_web` | Fixed Version | Compatible Non-Major Patch? |
|---|---|---|---|---|---|---|---|---|---|
| `react-router` | `6.30.6` | `GHSA-x8j4-g9rr-8j87` (High ReDoS), `GHSA-wrjc-x8rr-h8h6` (Mod), `GHSA-337j-9hxr-rhxg` (Mod SSR), `GHSA-7m2v-44vx-v55w` (Mod) | **HIGH** | `>=6.0.0 <7.18.3` | `react-router-dom > react-router` (transitive) | **Runtime** | **Partially reachable:** SPA client routing uses static route table (no SSR hydration, no server `redirect()`), so SSR/redirect advisories are not reachable; however, `matchRoutes` trailing-slash ReDoS (`GHSA-x8j4-g9rr-8j87`) executes client-side on crafted URL paths. | `7.18.7` (via `react-router-dom@7.18.7`) | **NO** (SemVer major required) |
| `react-router-dom` | `6.30.6` | Transitive via `react-router` | **MODERATE** | `6.0.0-alpha.0 - 7.17.0` | Direct | **Runtime** | Same as `react-router` above. | `7.18.7` | **NO** (SemVer major required) |
| `i18next` | `24.2.3` | `GHSA-6jcc-5g8w-32mx` (`deepExtend` DoS) | **MODERATE** | `<26.3.4` | Direct | **Runtime** | **Low / not reachable in current app:** only static bundled JSON (`vi/common.json`, `en/common.json`) is passed to `i18next.init`; no untrusted external JSON is merged into translation resources. | `27.2.12` (or `>=26.3.4`) | **NO** (SemVer major required) |
| `vitest` | `2.1.9` | `GHSA-5xrq-8626-4rwp` (Critical), `GHSA-82fw-gwwq-j7x9` (Mod) | **CRITICAL** | `<3.2.6`, `<4.1.11` | Direct | **Dev only** | Not in production bundle; affects local developer/CI test runner if exposed to untrusted network/tests. Dev server must stay bound to `127.0.0.1` only. | `5.1.2` | **NO** (SemVer major required) |
| `tinypool` | `1.1.1` | `GHSA-5gmw-xhrv-c9v3` (Critical RCE), `GHSA-85c8-ppgw-ccpr` (Critical RCE) | **CRITICAL** | `<=2.1.0`, `<2.1.2` | `vitest > tinypool` (transitive) | **Dev only** | Not in production bundle; reachable only if untrusted worker options reach Vitest runner. | via `vitest@5.1.2` | **NO** (SemVer major required) |
| `vite` (nested) | `5.4.21` | `GHSA-587h-7wmj-h5pm` (High) + 7 Mod/Low | **HIGH** | `<=6.4.3` | `vitest > vite`, `vite-node > vite` (transitive) | **Dev only** | Root `vite@6.4.6` is **already patched**; vulnerable `vite@5.4.21` exists only nested under `vitest@2.1.9`. | via `vitest@5.1.2` | **NO** (SemVer major required) |
| `esbuild` (nested) | `0.21.5` | `GHSA-67mh-4wv8-2f99` (Mod dev server CORS) | **MODERATE** | `<=0.24.2` | `vitest > vite@5 > esbuild` (transitive) | **Dev only** | Root `esbuild@0.25.12` is **already patched**; nested copy used only inside `vitest@2.1.9`. | via `vitest@5.1.2` | **NO** (SemVer major required) |
| `@vitest/mocker` | `2.1.9` | `GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8` | **MODERATE** | `<4.1.12` | `vitest > @vitest/mocker` (transitive) | **Dev only** | Not in production bundle; dev test runner only. | via `vitest@5.1.2` | **NO** (SemVer major required) |
| `vite-node` | `2.1.9` | Transitive via nested `vite@5.4.21` | **MODERATE** | `<=2.2.0-beta.2` | `vitest > vite-node` (transitive) | **Dev only** | Not in production bundle; dev test runner only. | via `vitest@5.1.2` | **NO** (SemVer major required) |

---

## 2. Remediation Policy Execution

- `npm audit fix --force` was **NOT** executed.
- **Zero unauthorized major migrations** occurred (`G2F-AC-013` PASS).
- Runtime routing inspection confirmed all navigation targets in `AppShell.tsx`, `AppRouter.tsx`, and feature pages use hardcoded internal paths (`/`..`/settings`) with no unvalidated external redirect parameters; dev/preview servers bind strictly to `127.0.0.1` (never exposed publicly).
- **Security Status:** `DEBT-03` remains **OPEN** until the user approves the major migration package below or records an explicit time-bound exception for dev-only advisories.

---

## 3. Proposed Major Migration Package (Requires Explicit User Approval)

| Package | Current | Target | Advisories Resolved | Breaking Changes & Impacted Files | Regression Scope & Rollback |
|---|---|---|---|---|---|
| `react-router-dom` | `6.30.6` | `7.18.7` | 1 High + 3 Moderate (runtime) | `src/app/router/AppRouter.tsx`, `AppShell.tsx`, `OverviewPage.tsx`, `tests/unit/providerDecoupling.test.tsx`, `tests/component/appSmoke.test.tsx` (v7 future flags / package consolidation) | Full Vitest + Playwright 15-route & Back/Forward suite; rollback via `git checkout package.json package-lock.json` |
| `i18next` | `24.2.3` | `27.2.12` (verify `react-i18next` peer compatibility) | 1 Moderate (runtime) | `src/i18n/index.ts`, `src/i18n/locales/{vi,en}/common.json` | i18n key parity unit test + VI/EN Playwright persistence test; rollback via lockfile |
| `vitest` | `2.1.9` | `5.1.2` (or latest Vite 6-compatible major) | 2 Critical + 1 High + 3 Moderate (dev-only) | `vitest.config.ts`, `tests/setup.ts`, `tests/unit/*`, `tests/component/*`, `tests/contracts/*` | Full `npm run test` (49 tests) + `npm run typecheck`; rollback via lockfile |
