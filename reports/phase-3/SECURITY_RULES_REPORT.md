# PHASE 3 SECURITY RULES & HARDENING REPORT (`V0.4-dev`)

**Date:** 2026-12-14  
**Rules File:** `database.rules.json`  
**Automated Verification:** `tests/rules/database.rules.test.ts` (**6/6 PASS** against RTDB Emulator `127.0.0.1:9000`)

---

## 1. Enforced Security Controls

| Control ID | Requirement | Implementation | Test Result |
|---|---|---|---|
| `SEC-001` | Backend-authoritative RBAC (`ADMIN`, `MEMBER`, `VIEWER`) | Every Callable re-reads `/users/{uid}` and `/homes/{homeId}/members/{uid}`; RTDB Rules check `status === 'ACTIVE'` and `role` | **PASS** |
| `SEC-002` | Deny-by-default RTDB Security Rules | Root `.read: false`, `.write: false`; explicit allowlists only | **PASS** |
| `SEC-003` | Prevent client state spoofing | Clients cannot write `reportedState`, `desiredState`, `commands`, `members/*/role`, `auditLogs`, `faceUsers`, `accessEvents` | **PASS** |
| `SEC-004` | Protect last active `ADMIN` & revoke disabled sessions | Transactional guard in `upsertMember` & `toggleMemberStatus`; `revokeRefreshTokens` + `disabled: true` | **PASS** |
| `SEC-006` | Zero biometric data in cloud/RTDB/Functions | Recursive denylist (`image`, `photo`, `embedding`, `vector`, `template`, `faceData`) in `shared.ts` AND `.validate` rules in `database.rules.json` | **PASS** |
| `SEC-007` | Prohibit remote door unlock in MVP | `door-01` / `DOOR_LOCK` / `!controllable` blocked in `sendDeviceCommand` & `upsertAutomation` with `DENIED` audit log | **PASS** |
| `ADR-019` | Environment & cross-home isolation | `u-otherhome-01` denied access to `home-demo-01`; `resolveFirebaseRuntimeConfig` rejects prod+emulator, wrong projectId, non-localhost hosts; Production Mock Isolation returns `EXIT 1` | **PASS** |

## 2. Dependency Security Audit Summary

- **Root Frontend Workspace (`npm audit`):** **0 vulnerabilities** (`EXIT 0`, saved to `reports/phase-3/evidence/npm-audit-root.json`).
- **Cloud Functions Workspace (`functions/`):** `EXIT 1` due to **9 moderate** transitive advisories inside `firebase-admin` / `firebase-functions` dependency chain (0 critical, 0 high; saved to `reports/phase-3/evidence/npm-audit-functions.json`). `functions/` is local-emulator-only in Phase 3 and not deployed to cloud; tracked in `DEFECT_REPORT.md` (`DEF-P3-002`).
