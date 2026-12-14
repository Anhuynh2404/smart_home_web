# DEPENDENCY MIGRATION REPORT — PHASE 2.2 (`V0.3.3-dev`)

**Date:** 2026-12-14  
**Branch:** `security/phase-2-dependency-migration`  
**Rollback Baseline (`V0.3.2-dev`):** `845a0a5`  
**Target Version:** `V0.3.3-dev`

---

## 1. Staged Migration Matrix

| Stage | Package | Previous | Target Installed | Reason & Resolved Advisories | Peer / Runtime Compatibility | Breaking Changes & Code Impact | Commit | Stage Result |
|---|---|---|---|---|---|---|---|---|
| **Stage A** | `react-router-dom` (`react-router`) | `6.30.6` | `7.18.7` (`--save-exact`) | Resolves 1 runtime HIGH (`GHSA-x8j4-g9rr-8j87`) + 3 runtime MOD (`GHSA-wrjc-x8rr-h8h6`, `GHSA-337j-9hxr-rhxg`, `GHSA-7m2v-44vx-v55w`) | `react >=18`, `react-dom >=18` (matches `react@18.3.1`) | Zero breaking code changes required; eliminated v6 future-flag stderr warnings; SPA `BrowserRouter` + 15 routes + 404 preserved | `f116390` | **PASS** |
| **Stage B** | `i18next` | `24.2.3` | `26.3.4` (`--save-exact`) | Minimum secure version resolving runtime MOD (`GHSA-6jcc-5g8w-32mx` `<26.3.4`) | Compatible with existing `react-i18next@15.7.4` (`i18next >=23.4.0`, `typescript ^5`); no `react-i18next` upgrade needed | Zero breaking code changes required; static local `vi`/`en` JSON resources & key parity preserved | `12bf6ab` | **PASS** |
| **Stage C** | `vitest` (and transitive test stack) | `2.1.9` | `5.1.2` (`--save-exact`) | Resolves 2 dev CRITICAL (`GHSA-5xrq-8626-4rwp`, `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`), 1 dev HIGH (`vite@5.4.21`), 3 dev MOD (`@vitest/mocker`, `esbuild@0.21.5`, `vite-node`) | `vite ^6.4.0` (matches `vite@6.4.6`), `node >=22.12 || >=24` (matches `v24.21.0`), `jsdom *` | Zero test code changes required; removed 24 obsolete nested transitive packages (`vite@5.4.21`, `esbuild@0.21.5`, `vite-node`) | `4a7fd1e` | **PASS** |
| **Stage D** | Remaining transitives | — | None needed | `npm audit` reached **0 vulnerabilities** after Stage C; zero overrides required | Clean `npm ci` (`EXIT 0`, 423 packages audited) | None | — | **PASS (N/A)** |

---

## 2. Unchanged Core Stack (Scope Protected)

- `react@18.3.1`, `react-dom@18.3.1`, `typescript@5.7.2`, `vite@6.4.6`, `tailwindcss@3.4.17`, `recharts@2.15.4`, `lucide-react@0.469.0`, `@playwright/test@1.49.1` were **not** unnecessarily upgraded.
- Zero `overrides` or `npm audit fix --force` hacks were introduced.
