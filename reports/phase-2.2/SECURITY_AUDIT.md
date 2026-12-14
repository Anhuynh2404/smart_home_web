# SECURITY AUDIT REPORT — PHASE 2.2 (`V0.3.3-dev`)

**Date:** 2026-12-14  
**Raw Evidence Files:**
- Before (Full): `reports/phase-2.2/npm-audit-before-full.json`
- Before (Prod): `reports/phase-2.2/npm-audit-before-prod.json`
- After (Full): `reports/phase-2.2/npm-audit-after-full.json`
- After (Prod): `reports/phase-2.2/npm-audit-after-prod.json`

---

## 1. Before vs After Comparison

| Severity / Scope | Before (`V0.3.2-dev`) | After (`V0.3.3-dev`) | Status |
|---|---:|---:|---|
| **Critical** | 2 | **0** | **RESOLVED** |
| **High** | 2 | **0** | **RESOLVED** |
| **Moderate** | 5 | **0** | **RESOLVED** |
| **Low / Info** | 0 | **0** | **CLEAN** |
| **Production (`--omit=dev`)** | 3 (1 High, 2 Mod) | **0** | **RESOLVED** |
| **Development-only** | 6 (2 Crit, 1 High, 3 Mod) | **0** | **RESOLVED** |
| **Total Vulnerabilities** | **9** | **0** | **CLOSED (`DEBT-03` RESOLVED)** |

---

## 2. Resolved Advisory IDs

- **Runtime (`react-router-dom@7.18.7`):** `GHSA-x8j4-g9rr-8j87` (High), `GHSA-wrjc-x8rr-h8h6` (Moderate), `GHSA-337j-9hxr-rhxg` (Moderate), `GHSA-7m2v-44vx-v55w` (Moderate).
- **Runtime (`i18next@26.3.4`):** `GHSA-6jcc-5g8w-32mx` (Moderate).
- **Dev-only (`vitest@5.1.2`):** `GHSA-5xrq-8626-4rwp` (Critical), `GHSA-5gmw-xhrv-c9v3` (Critical), `GHSA-85c8-ppgw-ccpr` (Critical), `GHSA-587h-7wmj-h5pm` (High + 7 nested `vite@5.4.21` advisories), `GHSA-82fw-gwwq-j7x9` (Moderate), `GHSA-qxg6-89mg-rqv8` (Moderate), `GHSA-67mh-4wv8-2f99` (Moderate).
- **Newly Introduced Advisories:** **0**.
- **Remaining Advisories:** **0**.

---

## 3. Application Security Controls Re-verified

- **Production Mock Isolation:** `VITE_DATA_PROVIDER=mock npm run build` refused with `EXIT 1`.
- **Routing Security:** Static internal SPA routes only; no unvalidated external redirects; no SSR mode.
- **i18n Security:** Static bundled local JSON resources only (`vi`/`en`); no remote/user-controlled translation merge.
- **IoT & Biometric Guardrails:** No remote door unlock (`SYS-FR-017`), no real camera/biometric capture (`0` `getUserMedia` calls, `SEC-006`), no secrets committed.
