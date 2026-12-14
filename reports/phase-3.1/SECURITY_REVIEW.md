# PHASE 3.1 BACKEND SECURITY, TRUST BOUNDARY & DEPENDENCY REVIEW (`V0.4.1-dev`)

**Date:** 2026-12-14

---

## 1. Dual-Boundary Authorization Verification (RTDB Rules + Cloud Functions)

All required negative scenarios from `WEB-PROMPT-03-002` §9 were independently verified:

| Threat / Negative Case | RTDB Rules (`database.rules.test.ts`) | Cloud Functions (`backend.integration.test.ts` & `phase3_1_verification.test.ts`) | Result |
|---|---|---|---|
| Unauthenticated read/write | Denied (root `.read: false`, `.write: false`) | `UNAUTHENTICATED` rejected | **PASS** |
| Role self-escalation (`members/*/role`) | Denied (`.write: false`) | `ADMIN`-only + backend `members/{uid}` re-read | **PASS** |
| Cross-home read/write (`home-isolation-02` -> `home-demo-01`) | Denied | User `homeId` derived server-side from `/users/{uid}` | **PASS** |
| Direct client write to `desiredState` / `reportedState` / `commands` / `auditLogs` / `faceUsers` / `accessEvents` | Denied | Only Callables / Gateway may write | **PASS** |
| Live deactivation of active authenticated user | RTDB `get()` denied immediately after `status=DISABLED` | Next Callable rejected (`MEMBER_DISABLED`); `FirebaseDataProvider` detaches listeners & clears snapshot (`MEMBER_REVOKED`) | **PASS** |
| Concurrent last active `ADMIN` demotion/disablement | N/A (client write blocked) | `Promise.allSettled([upsertMember, toggleMemberStatus])` — both rejected (`LAST_ADMIN_PROTECTED`) | **PASS** |
| Remote door unlock (`door-01` command or automation) | Client write blocked | Both `sendDeviceCommand` and `upsertAutomation` reject (`REMOTE_DOOR_UNLOCK_PROHIBITED`) + `DENIED` audit log | **PASS** |
| Biometric payload injection (top-level, nested array/object, `data:image/` URI) | `.validate` blocks `image`, `photo`, `embedding`, `vector`, `template`, `faceData` | `assertNoBiometricKeys` + `assertAllowedKeys` recursively block keys AND `data:image/` strings | **PASS** |

*Caveat:* Passing Local Emulator tests validates contract logic and rules syntax, **not** production IAM/App Check/TLS hardening (deferred to cloud deployment phases).

---

## 2. Mock IoT Gateway Trust Boundary (`tools/mock-gateway/index.ts`)

- **Actual Mechanism Classification:** **Firebase Admin SDK local-emulator test harness** (`tools/emulator/adminClient.ts`).
- **Safety Guards Enforced:** Hard fails unless `projectId === 'demo-smart-home-iot'` AND `databaseEmulatorHost` starts with `127.0.0.1:` or `localhost:`.
- **Important Honesty Note:** Because the local simulator uses Admin SDK, RTDB Security Rules do **not** restrict its privileged writes. Instead, we independently tested:
  1. Ordinary Website clients attempting Gateway-only writes → **DENIED** by `database.rules.json`.
  2. Restricted Gateway custom-token principal (`{ isGateway: true, homeId: 'home-demo-01' }`) in `database.rules.test.ts` → allowed `reportedState` & append-only `accessEvents`, **DENIED** overwrite of existing `accessEvents` and **DENIED** biometric keys.
  3. **ACK Integrity (`applyExecutionAck`, `CMD-20`):** Rejects wrong `homeId`, unknown `commandId`, mismatched `deviceId`, mismatched `desiredVersion`, duplicate ACKs (`DUPLICATE_ACK`), and stale versions (`OUT_OF_ORDER_ACK`) without mutating `reportedState`.
- **Phase 4 Boundary (`ADR-010`):** Real Python IoT Gateway on Raspberry Pi 3B **MUST NOT** use an Admin SDK service-account key; it must authenticate via a restricted custom token (`{ isGateway: true, homeId, gatewayId }`) enforced by `database.rules.json`.

---

## 3. Dependency Security Audit (`DEF-P3-002` Deep Dive)

Fresh UTF-8 audits saved to `reports/phase-3.1/evidence/npm-audit-{root,functions}-{full,prod}.json`:

- **Root Frontend Workspace (`smart-home-web`):** **0 vulnerabilities** (`0` critical, `0` high, `0` moderate, `0` low) in both full and `--omit=dev` trees.
- **Cloud Functions Workspace (`functions/`):** **0 critical, 0 high, 8 moderate** (all 8 stem from a **single** upstream transitive advisory):

| Field | Detail |
|---|---|
| Root Package | `uuid` (`<11.1.1`) |
| Advisory ID | `1119441` (`GHSA-w5hq-g745-h8pq`, CWE-787 / CWE-1285, CVSS 7.5, npm severity: `moderate`) |
| Title | `uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided` |
| Dependency Path | `firebase-admin@13.10.0` -> `@google-cloud/firestore`, `@google-cloud/storage`, `google-gax`, `retry-request`, `teeny-request`, `gaxios` -> `uuid` |
| Exposure | Runtime transitive only; **NOT invoked** by `smart-home-functions` (project does not use Firestore, Storage, or `uuid.v3/v5/v6` with `buf`; uses `ulid@2.3.0` and Node `crypto.randomUUID()`). |
| Applicability to Emulator Mode | **Non-blocking / Low Risk** (localhost-only emulator, no external network exposure). |
| Applicability to Future Cloud Deploy | **Applicable — Must Resolve Before Cloud Deploy** (Phase 9 / staging). |
| Fixed Version | Requires `firebase-admin@14.6.0` (`isSemVerMajor: true` — prohibited as unapproved major upgrade in Phase 3.1). |
| Recommended Mitigation | Keep `DEF-P3-002` **OPEN** for future cloud deployment; request user limited risk acceptance for Local Emulator Phase 3–4, and schedule controlled `firebase-admin@14.x` migration before any Cloud deployment. |
