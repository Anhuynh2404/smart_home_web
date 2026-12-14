# PHASE 0 FINAL ENGINEERING REVIEW (`V0.1.1-dev`)

- **Date:** 2026-12-13
- **Previous Baseline:** `V0.1-dev` (preserved in `reports/phase-0/REPORT.md` & `verification-result.json`)
- **Current Revision:** `V0.1.1-dev`
- **Scope:** Website-only (`ANDROID_SPEC.md` preserved as `DEFERRED`; zero production source code or cloud deployment).

## 1. Change Log (`V0.1-dev` → `V0.1.1-dev`)

| File Changed                                                     | Reason                                                           | Previous (`V0.1-dev`)                                                                                                                                | Corrected (`V0.1.1-dev`)                                                                                                                                                                                                     | Impacted IDs                                                            |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `docs/MASTER_SPEC.md`                                            | Final review findings `REV-004`, `REV-005`, `REV-006`, `REV-008` | 4-fact `SYS-FR-009`; JDK listed as Phase 1 blocker; `Smart_Home_AI_Ws/SPEC.md` blocking Phase 0; `face-edge` threshold conflict unrecorded           | 5-fact `SYS-FR-009`; JDK moved to Phase 3 blocker; `Smart_Home_AI_Ws/SPEC.md` classified optional/non-blocking; `CONFLICT-FE-01` recorded (`W-15`); Pi power risk detailed (`ISSUE-03`); Phase 1 linked to `PHASE_1_PLAN.md` | `SYS-FR-009`, `ISSUE-01`, `ISSUE-03`, `ISSUE-06`, `ADR-002`             |
| `docs/DATABASE_SCHEMA.md`                                        | `REV-002`, `REV-006`                                             | Missing `feedbackMode`, `ackVersion`, `EXPIRED_AT_NODE`; `automation.action` lacked `NOTIFY`; stale out-of-order ack could overwrite `reportedState` | Added `feedbackMode=OPEN_LOOP`, `ackVersion`, `EXPIRED_AT_NODE`, `automation.action.type` (`DEVICE_COMMAND`/`NOTIFY`); out-of-order ack guard                                                                                | `SYS-FR-005..007`, `SYS-FR-019`, `TC-055`                               |
| `docs/API_CONTRACT.md`                                           | `REV-001`, `REV-002`, `REV-006`                                  | Relative TTL only; transport vs execution ack implicit; no out-of-order ack guard                                                                    | Dual `expiresAt`+`ttlMs`; explicit transport `PUBACK` vs execution `ack`; post-`TIMEOUT` reconciliation & `OUT_OF_ORDER_ACK`; MQTT `null` → RTDB omitted                                                                     | `SYS-FR-005..007`, `WEB-FR-008`, `TC-016`, `TC-055`                     |
| `docs/MQTT_PROTOCOL.md`                                          | `REV-001`, `REV-003`                                             | `cleanSession=false` on ESP32 + relative-only TTL could extend validity across reconnect; `face/progress` not marked non-fabricated                  | `cleanSession=true` on ESP32 + absolute `expiresAt` (NTP) + `ttlMs`; `face/progress` marked strictly optional (`DEP-FE-02`)                                                                                                  | `SYS-FR-007`, `SYS-FR-010`, `SEC-010`, `TC-016`                         |
| `docs/SYSTEM_ARCHITECTURE.md`                                    | `REV-003`, `REV-005`                                             | 4-fact access table; no `FaceServiceProvider` / `MockFaceServiceProvider` boundary                                                                   | 5-fact access table; explicit `FaceServiceProvider` / `MockFaceServiceProvider` decoupling for Phases 1–2                                                                                                                    | `SYS-FR-009`, `SYS-CON-007`, `ADR-021`                                  |
| `docs/WEBSITE_SPEC.md`                                           | `REV-003`, `REV-005`                                             | `WEB-FR-015` implied mandatory pose steps; `WEB-FR-019` merged door state                                                                            | `WEB-FR-015` clarifies optional pose progress (never fabricated); `WEB-FR-019` separates door position & lock state                                                                                                          | `WEB-FR-015`, `WEB-FR-019`                                              |
| `docs/TEST_PLAN.md`                                              | `REV-007`                                                        | 54 TCs (missing late/out-of-order ack reconciliation); `SYS-CON` lacked formal matrix & 4 coverage metrics                                           | Added `TC-055`, updated `TC-016`, added §4.1 `SYS-CON` Verification Matrix & §4.2 4 Coverage Metrics                                                                                                                         | `SYS-FR-005..007`, `SYS-CON-001..007`, `WEB-FR-008`, `TC-016`, `TC-055` |
| `docs/UI_DESIGN_SYSTEM.md`, `docs/SECURITY_SPEC.md`, `AGENTS.md` | Revision bump                                                    | `V0.1-dev`                                                                                                                                           | `V0.1.1-dev`                                                                                                                                                                                                                 | –                                                                       |

## 2. Facial Recognition Integration & `face-edge` Dependencies (Task 04)

- **Observed availability:** `face_service.py`, `enroll.py`, `matcher.py`, `calibrate_threshold.py`, and trained weights remain **UNAVAILABLE** in `D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge`.
- **Internal `face-edge/SPEC.md` conflict (`CONFLICT-FE-01`):** Line 203 selects `T_margin` on the test set ("tập kiểm thử"), contradicting Line 239 which prohibits using the test set for threshold selection. Original `SPEC.md` preserved untouched; recommended resolution: calibrate both `T_accept` and `T_margin` exclusively on a separate calibration/validation split.
- **External Interface Dependency Records (for `face-edge` owner; do NOT edit `face-edge` from here):**
  - `DEP-FE-01`: Structured `EnrollResult` (status, `sample_count`, `model_version`, explicit `failure_reason`).
  - `DEP-FE-02`: Optional enrollment progress callback (pose/sample count) — if unavailable, gateway/UI must NOT fabricate steps.
  - `DEP-FE-03`: Optional local enrollment cancellation hook.
  - `DEP-FE-04`: Explicit `set_user_active(user_id, active) -> bool / result` confirmation.
  - `DEP-FE-05`: Explicit `delete_user(user_id) -> bool / result` with storage verification.
  - `DEP-FE-06`: Service health check API (state `RUNNING/ERROR`, active user count, last error).
  - `DEP-FE-07`: Loaded `model_version` and active threshold metadata query.
- **Phase 1–2 Decoupling:** `FaceServiceProvider` interface + `MockFaceServiceProvider` (strictly `[SIMULATED]`, covering enrollment states, recognition events, service status, diagnostics, failure/timeout/offline scenarios; never interpreted as real recognition).

## 3. Raspberry Pi 3B Power & Resource Risk (Task 05)

- **Evidence:** `face-edge/reports/pi_benchmark_20261128T143606495175Z/summary.csv` records `throttled=0x50005` before and after all 18 TFLite synthetic runs (under-voltage and CPU throttling active). **Not valid as production performance evidence; power issue is NOT resolved.**
- **Risk scope (`ISSUE-03`):** Unstable PSU + CPU throttling + 1 GB RAM shared across `FaceService`, Mosquitto, and Python Gateway risk recognition latency spikes, OOM kills, and SQLite corruption.
- **Mandatory Phase 5 Acceptance Evidence:**
  1. Verified stable 5V ≥2.5A PSU with `vcgencmd get_throttled` current flags cleared (`0x0` preferred; current undervoltage/throttle bits `0`).
  2. Documented benchmark conditions (ambient/CPU temp, thread count, runtime).
  3. Measured network inference latency AND end-to-end recognition latency (`camera → detect → align → infer → match → Decision`).
  4. Combined RAM/CPU usage with FaceService + Mosquitto + Gateway running concurrently.
  5. Continuous operation soak results (≥ 1 h FaceService per `face-edge`, 24 h system per `SYS-NFR-010`).
- **Non-blocking for Phases 1–2:** Website UI Foundation and Mock UI proceed independently.

## 4. Development Environment Readiness Matrix (Task 06)

| Tool / Dependency                                         | Observed Status (2026-12-13)                                                       | Classification                                    | Notes                                                                |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------- |
| Node.js                                                   | `v24.21.0` (verified)                                                              | **REQUIRED FOR PHASE 1**                          | Ready                                                                |
| npm                                                       | `11.19.0` (verified)                                                               | **REQUIRED FOR PHASE 1**                          | Ready                                                                |
| Git                                                       | `2.55.0.windows.5` (verified)                                                      | **REQUIRED FOR PHASE 1**                          | Ready                                                                |
| Vite, TypeScript, React, Tailwind, shadcn/ui, Vitest, Ajv | Not yet installed (Phase 0 stop rule)                                              | **REQUIRED FOR PHASE 1**                          | Install at Phase 1 start                                             |
| Browser / Playwright binaries                             | Not yet installed (Phase 0 stop rule)                                              | **REQUIRED FOR PHASE 1**                          | Install at Phase 1 start                                             |
| Firebase CLI                                              | Found (`firebase.ps1`), version **unverified** (`EPERM` on configstore in sandbox) | **REQUIRED FOR PHASE 3**                          | Non-blocking for Phase 1–2                                           |
| JDK (≥ 11, 21 recommended)                                | **NOT FOUND** (`java` missing)                                                     | **REQUIRED FOR PHASE 3**                          | Blocks Firebase Emulator Suite in Phase 3; **NOT a Phase 1 blocker** |
| Python                                                    | Inaccessible in sandbox (`python.exe` store alias/error)                           | **REQUIRED FOR HARDWARE INTEGRATION** (Phase 4–5) | Non-blocking for Phase 1–3                                           |
| Mosquitto / MQTT tools                                    | **NOT FOUND** locally                                                              | **REQUIRED FOR HARDWARE INTEGRATION** (Phase 4)   | Runs on Raspberry Pi                                                 |

## 5. Original Specification Integrity & Inaccessible Reference (Task 08)

- **`D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge\SPEC.md`:**
  - Confirmed read-only access: **YES** (326 lines read).
  - Reported absence of modifications by agent: **YES** (no write/edit call ever targeted external repo).
  - Hash comparison: **UNVERIFIED / NOT RUN** (no trusted original baseline checksum exists, and sandbox blocks PowerShell access outside workspace).
  - **Manual verification commands for user (PowerShell):**
    ```powershell
    git -C D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge status --short SPEC.md
    Get-FileHash D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge\SPEC.md -Algorithm SHA256
    ```
- **`D:\anhc_ws\Smart_Home_AI_Ws\SPEC.md`:** Access denied in sandbox. Classified as **OPTIONAL** supplementary reference (non-blocking for Website Phase 1–2 because Website-only scope, confirmed hardware, 12 modules, and shared backend requirements are explicitly defined in the user's Phase 0 prompts).
