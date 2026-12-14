# PHASE 3 DEFECT REPORT (`V0.4-dev`)

**Date:** 2026-12-14

| ID | Severity | Area | Description | Resolution | Status |
|---|---|---|---|---|---|
| `DEF-P3-001` | S2 (High) | `functions/src/index.ts` (`toggleMemberStatus`, `upsertMember`) | RTDB `.transaction()` first-pass passes `current = null`; early return falsely triggered `404 Member not found` instead of retrying against server state to enforce last-ADMIN protection. | Added explicit `if (current === null) return current;` retry handling and pre-check in `toggleMemberStatus`; verified with `backend.integration.test.ts` (`8/8 PASS`). | **CLOSED** |
| `DEF-P3-002` | S3 (Moderate) | `functions/package.json` transitive deps | `npm --prefix functions audit` reports 9 moderate transitive advisories (0 critical, 0 high) from upstream `firebase-admin` / `firebase-functions` packages. Root frontend workspace has **0 vulnerabilities**. | Documented in `reports/phase-3/evidence/npm-audit-functions.json`. Functions run strictly in local emulator in Phase 3 (not cloud-deployed). Upgrade `firebase-functions` / `firebase-admin` when moving to Phase 4+ / cloud staging. | **OPEN (Tracked / Low Risk in Local Emulator)** |
| `DEF-P3-003` | S4 (Low) | `docs` / `reports/phase-2.1/ADR_REVIEW.md` | Historical Phase 2.1 summary had a typo citing `30s` command TTL while authoritative `docs/MASTER_SPEC.md` and `docs/API_CONTRACT.md` specify `15s TTL / 10s ackDeadline`. | Enforced authoritative `15000 ms / 10000 ms` in `functions/src/index.ts`, `tools/emulator/seed.ts`, and verified via assertion in `backend.integration.test.ts`. | **CLOSED (Documented)** |
| `DEBT-04` | Carried-forward | Firebase Emulator Environment | Previously `BLOCKED` in Phase 2.2 due to missing JDK. | Host verified (`Temurin JDK 21.0.13.1 LTS`, `firebase-tools@15.37.0`); Auth, RTDB, Functions Emulators started and executed full Rules + Integration + E2E suites. | **CLOSED** |
