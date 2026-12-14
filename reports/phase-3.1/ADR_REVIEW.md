# PHASE 4 ARCHITECTURE DECISION REVIEW PACKAGE (`V0.4.1-dev`)

**Prepared for:** User approval prior to authorizing Phase 4 (`V0.5-dev` — ESP32-C3 & MQTT Integration)  
**Note:** No ADR below is marked `APPROVED` without explicit user authorization (`AGENTS.md` §5).

---

## 1. ADRs Requiring Decision Before Phase 4

| ADR ID | Topic | Recommended Option | Alternatives | Security Impact | Hardware Dependencies | Verification Method | Current Status |
|---|---|---|---|---|---|---|---|
| `ADR-007` | Local MQTT Broker Deployment | **Mosquitto on Pi 3B, LAN-only** with username/password auth, per-client unique IDs, topic ACLs, non-retained commands | Cloud MQTT broker (exposes control plane to WAN; increases latency & cost) | Prevents public broker exposure (`SYS-NFR-006`); enforces least-privilege topic ACLs | Raspberry Pi 3B on same LAN as ESP32-C3 | ACL negative tests + external port scan | **PROPOSED — Approval Required** |
| `ADR-008` | Pi 3B Resource Budget | **Co-locate Mosquitto + Python Gateway on Pi 3B** with measured memory/CPU budget (leaving ≥ 300 MB headroom for Phase 5 `FaceService`, `SYS-NFR-008`) | Dedicated second host for Gateway/Broker | Prevents OOM crashes and SQLite corruption during Phase 5 | Pi 3B (1 GB RAM) + stable 5V ≥ 2.5A PSU (`ISSUE-03`) | 1h+ RSS/CPU/temp & `vcgencmd get_throttled` measurement (not assumed feasible without measurement) | **PROPOSED — Approval Required** |
| `ADR-009` | Python IoT Gateway Structure | **Single non-root `systemd` Python service** with modular `Cloud Bridge` / `Access Controller` / `Face Adapter` (`Face Adapter` stubbed in Phase 4) | Multiple separate OS processes (higher RAM overhead on Pi 3B) | Runs non-root; isolates `FaceService` from network in Phase 5 | Pi 3B OS (Raspberry Pi OS / Python 3.11+) | `systemd` status, non-root UID check, restart recovery test | **PROPOSED — Approval Required** |
| `ADR-010` | Gateway Authentication to Firebase | **Option B: Restricted custom token via provisioning flow** (`{ isGateway: true, homeId, gatewayId }`) enforced by RTDB Rules | Option A: Admin SDK service account JSON on Pi (**NOT recommended** — leaks full DB access if Pi is stolen) | Limits blast radius to Gateway-owned paths (`reportedState`, `sensors`, `accessEvents`, `systemEvents`) | Pi 3B local encrypted/root-protected token storage | Security Rules test verifying Gateway token cannot write `desiredState`, `members`, `auditLogs` | **PROPOSED — Approval Required** |
| `ADR-018` | ESP32-C3 Startup Behavior | **Safe boot OFF** (MOSFET GPIOs pulled `LOW` on reset/boot) + publish retained state; Website displays `UNKNOWN` until fresh report | Restore last state on boot (risk of unintended load energization after power outage) | Prevents electrical hazard/surprise actuation after brownout | Hardware gate pull-down resistors on Lamp/Fan MOSFETs | Power-cycle HIL test + Website `UNKNOWN` state check | **PROPOSED — Approval Required** |

---

## 2. Other Pending Decisions (Not Blocking Phase 4 Local Emulator HIL)

| ID | Topic | Status | Timing |
|---|---|---|---|
| `ADR-015` | Telemetry & log retention (raw 7d / hourly 400d / commands 30d / audit 365d) | **PROPOSED** | Required before Cloud Functions scheduled pruning (Phase 7/9) |
| `ISSUE-12` | Firebase RTDB Cloud Region / Data Residency (`asia-southeast1` recommended for VN latency) | **OPEN / PERMANENT SETTING** | Must be chosen **before** creating any real Firebase Cloud project (not required while on Local Emulator) |
| `ADR-005` / `ADR-006` | Door lock actuator & physical position/lock feedback sensors | **PROPOSED / TBD** | Required before Phase 5 physical door integration |
| `ADR-012` / `ADR-013` | Face enrollment policy & presentation-attack restriction | **PROPOSED** | Required before Phase 5 real face integration |
