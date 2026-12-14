# PHASE 3 ADR APPROVAL PACKAGE (`V0.3.2-dev`)

**Date:** 2026-12-14  
**Note:** No ADR below has been self-approved. All listed ADRs remain `PROPOSED` (or `OPEN` for `ISSUE-12`) pending explicit user authorization.

---

## 1. Decision Summary Table

| ID | Topic | Current Status | Recommended Option | Alternative(s) | Security / Cost Impact | Required Approval Timing |
|---|---|---|---|---|---|---|
| **ADR-002** | Firebase Billing & Deployment | `PROPOSED` | **Emulator-first in Phase 3** (Spark/local emulators only; **no Blaze activation, no production deploy**) | Enable Blaze immediately for Cloud Functions deploy | **Cost: \$0** in Phase 3; avoids accidental billing while validating Auth, RTDB Rules & Functions locally | **Before Phase 3 start** |
| **ADR-010** | Gateway Authentication | `PROPOSED` | Dedicated **Service Account** (scoped custom claims / least-privilege RTDB & Function access) on Pi 3B; mocked via Emulator Auth/Admin SDK in Phase 3 | Shared static API key (weaker rotation/audit) or device custom token exchange | High security impact: prevents compromised LAN client from impersonating gateway | **Before Phase 4 (can use Emulator stub in Phase 3)** |
| **ADR-015** | Data Retention | `PROPOSED` | Telemetry 30 days, Access Events 90 days, Audit Logs 180 days, Notifications 30 days (scheduled cleanup) | Indefinite retention (unbounded RTDB cost) or 7-day short window | Controls RTDB storage size and privacy exposure (`SEC-006`) | **Before Phase 3 RTDB schema freeze / Phase 7 prod** |
| **ADR-016** | Command TTL & Ack Deadline | `PROPOSED` | `ackDeadline = 10s`, `expiresAt = 30s` (absolute UTC epoch ms — never relative MQTT TTL), terminal `TIMEOUT` immutable | Shorter (5s/15s — higher false timeouts on Wi-Fi) or longer (30s/60s — stale physical action risk) | Prevents delayed/reconnected commands from causing unintended physical switching | **Before Phase 3 `sendDeviceCommand` Function** |
| **ADR-017** | Offline Fail-Fast & Buffering | `PROPOSED` | **Fail-fast** remote device commands when controller/gateway is offline (`DEVICE_OFFLINE`); buffer read-only access/telemetry events locally on Pi with bounded queue | Queue remote actuator commands until reconnect (**unsafe** — delayed switching) | Critical safety & state-honesty protection | **Before Phase 3 `sendDeviceCommand` Function** |
| **ADR-019** | Environment Separation | `PROPOSED` | Separate `emulator` / `dev` / `staging` / `prod` Firebase configs; strict `vite.config.ts` & `providerFactory.ts` guard refusing mock mode in production | Single shared Firebase project (high risk of test data polluting prod) | Prevents test scripts or demo artifacts from touching production RTDB | **Before Phase 3 start** |
| **ISSUE-12** | RTDB Region Selection | `OPEN` | **`asia-southeast1` (Singapore)** for lowest latency to Vietnam (~30–50ms) | `us-central1` (higher RTT ~200ms) | Lower realtime command/telemetry latency; no extra cost tier for region choice | **Before real Firebase project creation (deferrable during pure Emulator Phase 3)** |

---

## 2. Recommended Phase 3 Authorization Scope

1. **Approve for Phase 3 (Emulator-First):** `ADR-002` (Emulator-only, no Blaze), `ADR-016`, `ADR-017`, `ADR-019`.
2. **Defer to Phase 4 / Real Cloud Provisioning (optional during Emulator-only Phase 3):** `ADR-010` (real Pi service account provisioning), `ADR-015` (scheduled production retention), `ISSUE-12` (real RTDB region creation).
