# TEST PLAN – Smart Home IoT Website

Status: DRAFT V0.1.1-dev, **PENDING USER APPROVAL**. **All test cases below are currently `NOT RUN`.** No functional or system test has been executed during Phase 0 (only document consistency checks are run and reported separately in the Phase 0 reports).

## 1. Objectives and scope
Verify every approved requirement (`SYS-FR-*`, `SYS-NFR-*`, `WEB-FR-*`, `WEB-NFR-*`, `SEC-*`) across the Website, shared Firebase backend, MQTT protocol, ESP32-C3 integration and Raspberry Pi FaceService integration using risk-based, evidence-backed testing. Android is out of scope (DEFERRED).

## 2. Testing levels and techniques

| Level | Tooling | Focus |
|---|---|---|
| Unit Testing | Vitest | Domain logic (command state machine, `isStale`, `deriveSyncState`, role checks, validators), Cloud Function handlers |
| Component Testing | Vitest + React Testing Library | Device cards, sensor cards, forms, dialogs, state matrices (loading/empty/error/offline/denied) |
| UI / E2E Testing | Playwright (Chromium, Firefox, WebKit) | All 12 modules, responsive (`360px`, `768px`, `1280px`), Light/Dark, VI/EN, axe-core a11y |
| Contract Testing | Vitest + Ajv; Python `jsonschema` | Shared JSON Schemas in `contracts/`, API ↔ DB ↔ MQTT mappings, biometric key rejection |
| Integration Testing | Firebase Emulator Suite (Auth, RTDB, Functions) | Rules access matrix, callables, transactions, token revocation, sweepers, gateway bridge |
| System Testing | Real hardware (ESP32-C3 + Pi 3B + Mosquitto + USB camera) | End-to-end telemetry, actuation, offline/reconnect, local face enrollment/deletion |
| Security Testing | Emulator rules tests, `gitleaks`, `npm audit`, CSP check, external port scan | RBAC, deny-by-default, replay, brute force, XSS, biometric privacy, broker isolation |
| Performance Testing | Playwright/Lighthouse CI, Pi RSS/latency logs, command round-trip logs | Measured only; no targets claimed without logs |
| Stability / Soak Testing | 1 h (FaceService) & 24 h (system) continuous run scripts | Crash-free run, memory trend, CPU temp, `vcgencmd get_throttled` |
| Regression Testing | Automated CI suite + Phase 8 full matrix | Re-run prior phase suites before every gate |
| User Acceptance Testing | Guided checklist with stakeholder | Real usage scenarios in Vietnamese & English |

Techniques applied: **Equivalence Partitioning (EP)**, **Boundary Value Analysis (BVA)**, **Decision Table Testing (DT)**, **State Transition Testing (ST)**, **Error Guessing (EG)**, **Fault Injection (FI)**.

## 3. Environment, entry/exit criteria, evidence and defect rules
- **Environment prerequisites (Phase 0 observation):** Node 24.21.0 and npm 11.19.0 present; `firebase-tools` installed (unverified in sandbox); **JDK missing** (blocks Emulator Suite); hardware (ESP32-C3, Pi 3B, Mosquitto, camera, door actuator) not connected to dev machine → hardware tests stay `BLOCKED` until executed on real hardware with logs.
- **Entry criteria (per phase):** Previous phase gate `PASS`; approved scope and contracts; test environment available (or explicit `BLOCKED` recorded).
- **Exit criteria (per phase):** All in-scope P0 test cases executed; zero open Severity 1 (Critical) or Severity 2 (High) defects; evidence stored in `reports/phase-N/`; RTM updated; user approval obtained.
- **Allowed statuses:** `PASS`, `FAIL`, `BLOCKED`, `NOT RUN`. Never mark a simulated/mock run as `PASS` for a hardware requirement (label `SIM` and keep hardware TC `BLOCKED` until real run).
- **Evidence rules:** Every `PASS` requires command, date, environment, and artifact path in `reports/phase-N/`.
- **Defect management:** Logged in `reports/defects.md` (`DEF-XXX | Phase | Severity S1–S4 | Requirement | TC | Summary | Evidence | Status`).

## 4. Test cases

All test cases have **Execution Status = `NOT RUN`**.

| TC ID | Related Requirements | Objective | Technique | Pri | Preconditions | Test Data | Test Steps | Expected Result | Postconditions | Required Evidence | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-001 | WEB-FR-001, SEC-001 | Valid login and logout | EP | P0 | Active MEMBER account in Auth + `members` | Valid email/password | 1. Open `/login` 2. Submit credentials 3. Verify `/` 4. Click Logout | Authenticated session opened; logout clears session & redirects to `/login` | Signed out | Playwright log + trace | NOT RUN |
| TC-002 | WEB-FR-001, SEC-011 | Invalid login & brute-force throttling | EP, EG | P0 | Existing and non-existing emails | Wrong password ×6; unknown email | 1. Submit wrong password 6 times 2. Submit unknown email | Identical generic error; throttled after threshold (5) | Account intact | Emulator/Playwright log | NOT RUN |
| TC-003 | WEB-FR-003 | Password reset without enumeration | EP | P0 | `/forgot-password` open | Registered + unregistered email | 1. Submit both emails | Identical neutral confirmation message | None | Playwright log | NOT RUN |
| TC-004 | WEB-FR-002, SEC-004, SEC-017 | Disabled account forced sign-out & token revocation | ST | P0 | Active user signed in | ADMIN disables user | 1. User has active session 2. ADMIN calls `OP-USER-004` DISABLED 3. User calls `OP-CMD-001` | Function rejects `MEMBER_DISABLED`; UI redirects to `/login` | Tokens revoked | Emulator test log | NOT RUN |
| TC-005 | SYS-FR-014, WEB-FR-004, SEC-001 | RBAC decision table across ADMIN/MEMBER/VIEWER | DT | P0 | 3 users (ADMIN, MEMBER, VIEWER) | Matrix actions (control, face enroll, user role, audit) | 1. Call each Function & RTDB read with each role 2. Attempt direct UI URL access | Only matrix-allowed cells succeed; denied returns `FORBIDDEN` and UI permission-denied | Unchanged state | Rules + Function test log | NOT RUN |
| TC-006 | SEC-002 | RTDB deny-by-default & cross-home isolation | EP, EG | P0 | Home A and Home B seeded | Unauth client; Home A user; unknown keys | 1. Read/write root 2. Home A user reads Home B 3. Direct write `desiredState`/`commands`/`members` 4. Write extra unknown key | All rejected by Rules | DB unchanged | `@firebase/rules-unit-testing` log | NOT RUN |
| TC-007 | SEC-003 | App Check enforcement | EP | P0 | Prod-mode config / enforcement check | Request without App Check token | 1. Invoke callable without App Check token | Rejected `APP_CHECK_FAILED` | None | Function/config test log | NOT RUN |
| TC-008 | SYS-FR-001, WEB-FR-010 | DHT22 valid temperature & humidity monitoring | EP, BVA | P0 | ESP32 + DHT22 online | Valid readings (27.4 °C, 61.2 %; boundaries −40, 80, 0, 100) | 1. Publish telemetry 2. Observe `/environment` and `/` | Values displayed within 2 intervals with `VALID` quality and `lastSeen` | Stored in `sensors` & `telemetryHistory/raw` | Gateway + Playwright log | NOT RUN |
| TC-009 | SYS-FR-001, WEB-FR-010 | Invalid DHT22 sensor data handling | BVA, EG | P0 | ESP32 online | `NaN`, `-99`, `150 °C`, `120 %`, `quality=INVALID` | 1. Publish out-of-range/invalid payloads | Stored with `quality=INVALID`, excluded from `telemetryHistory` and charts; UI shows invalid badge | No chart corruption | Unit + integration log | NOT RUN |
| TC-010 | SYS-NFR-003, WEB-FR-005, WEB-FR-010 | Stale data detection at boundary | BVA | P0 | `staleSeconds=30` | `lastSeen` at 29 s, 30 s, 31 s | 1. Advance clock past 30 s without updates 2. Send fresh reading | `STALE` badge appears at > 30 s and clears on fresh reading | Fresh state | Unit + UI test log | NOT RUN |
| TC-011 | SYS-FR-002, WEB-FR-012 | PIR motion event & debounce | EP, BVA | P0 | HC-SR501 online | `MOTION`, rapid triggers, `CLEAR` | 1. Trigger motion 2. Trigger again within debounce 3. Wait for clear | Single debounced `MOTION` event shown in Environment & Security Center, then `CLEAR` | Logged in `telemetryHistory/motion` | Integration log | NOT RUN |
| TC-012 | WEB-FR-011 | Historical environmental charts & range filtering | EP | P0 | Seeded raw (7 d) and hourly (30 d) data with a 2 h gap | Ranges `1h`, `24h`, `7d`, `30d` | 1. Switch each range 2. Inspect gap rendering | Correct series fetched (`hourly` for `30d`); gap rendered as break (not interpolated) | None | Playwright screenshot + log | NOT RUN |
| TC-013 | SYS-FR-003, SYS-FR-005, SYS-FR-006, WEB-FR-006, WEB-FR-007, WEB-FR-008 | Lamp ON/OFF full command lifecycle | ST | P0 | Lamp online, initially `OFF` | `SET_POWER ON`, then `OFF` | 1. Click Lamp ON 2. Verify `PENDING` (requested≠reported) 3. Verify `SENT` 4. Node acks `OK` 5. Repeat for OFF | UI shows `PENDING` while awaiting ack, `SUCCESS` and `ON` only after valid ack; `desiredState` and `reportedState` both tracked | Lamp `OFF` | Integration + E2E log | NOT RUN |
| TC-014 | SYS-FR-004, SYS-FR-005, WEB-FR-006 | Fan ON/OFF full command lifecycle | ST | P0 | Fan online, initially `OFF` | `SET_POWER ON`, then `OFF` | 1. Request Fan ON 2. Observe lifecycle to `SUCCESS` 3. Request Fan OFF | Fan `reportedState` updates only on ack; command history records both | Fan `OFF` | Integration + E2E log | NOT RUN |
| TC-015 | SYS-FR-005, WEB-FR-008, SYS-NFR-002 | Missing acknowledgement → TIMEOUT | ST, FI | P0 | Lamp online; `ackDeadline=10s` | Drop MQTT `ack` | 1. Send Lamp ON 2. Block `ack` from node 3. Wait > 10 s | Command transitions `SENT → TIMEOUT`; UI shows "No response" + retry; does NOT show `ON` or `SUCCESS` | Pending cleared | Fault-injection log | NOT RUN |
| TC-016 | SYS-FR-005, SYS-FR-007, SYS-NFR-002, SEC-010 | Expired command never executed (including delayed/reconnected MQTT delivery) | ST, BVA, FI | P0 | Command created with `ttlMs=3000`; gateway paused 5 s; also test node disconnect/reconnect with `cleanSession=true` and NTP `expiresAt` | Expired command | 1. Issue command while gateway paused 2. Resume gateway after `expiresAt` 3. Inject delayed `cmd` with past `expiresAt` to NTP-synced node | Gateway marks `EXPIRED` and never publishes; node discards any delayed `cmd` past `expiresAt` (`EXPIRED_AT_NODE`); `cleanSession=true` prevents broker replay | Zero actuation | Integration log | NOT RUN |
| TC-017 | SYS-FR-007, SEC-010 | Duplicate `clientRequestId` and MQTT `commandId` redelivery | EG, FI | P0 | Lamp online | Same `clientRequestId` twice; same MQTT `cmd` delivered twice | 1. Call `OP-CMD-001` twice with same `clientRequestId` 2. Replay MQTT `cmd` packet | Only one command created; node returns `DUPLICATE` and does not re-actuate | Single actuation | Function + gateway + node log | NOT RUN |
| TC-018 | SYS-FR-007 | Concurrent commands for same device (latest wins) | ST, EG | P0 | Lamp online | `ON` followed immediately by `OFF` | 1. Send two concurrent requests | Optimistic version increments; older pending command marked `FAILED(SUPERSEDED)`; final `reportedState` matches latest | Consistent state | Function + integration log | NOT RUN |
| TC-019 | SYS-FR-005 | Invalid command state transitions rejected | ST | P0 | Command in `SUCCESS` | Attempt `SUCCESS→PENDING`, `PENDING→SUCCESS` | 1. Gateway tries invalid transition in RTDB | Rejected by RTDB Rules | Status unchanged | Rules test log | NOT RUN |
| TC-020 | SYS-FR-008, WEB-FR-005 | ESP32 disconnection (LWT / missed heartbeat) | FI | P0 | ESP32 online | Cut ESP32 power/Wi-Fi | 1. Disconnect ESP32 2. Wait for LWT/3 heartbeats 3. Attempt Lamp ON | Status becomes `OFFLINE`; notification created; `OP-CMD-001` fails fast `DEVICE_OFFLINE` | Marked offline | Integration + hardware log | NOT RUN |
| TC-021 | SYS-FR-008, WEB-FR-027 | Raspberry Pi / Gateway disconnection | FI | P0 | Gateway online | Stop gateway service | 1. Stop gateway 2. Wait 3 heartbeat intervals 3. Attempt command | `/system/gateway.status=OFFLINE`; command rejected `GATEWAY_OFFLINE`; Diagnostics shows offline | Marked offline | Integration log | NOT RUN |
| TC-022 | SYS-FR-016, SYS-NFR-007 | Internet loss & reconnection with local buffering | FI | P0 | Pi + ESP32 + FaceService running | Block WAN on Pi for 5 min; generate 3 local access events | 1. Disconnect WAN 2. Trigger local recognition & local MQTT 3. Restore WAN | Local recognition & MQTT continue; after restore all 3 events flush once (idempotent), state reconverges ≤ 60 s | Zero duplicates | Gateway + DB log | NOT RUN |
| TC-023 | SYS-NFR-007 | MQTT broker failure & recovery | FI | P0 | System running | Stop Mosquitto 30 s then restart | 1. Stop Mosquitto 2. Observe Diagnostics 3. Restart Mosquitto | `mqttBrokerUp=false` reported; commands fail fast; after restart nodes reconnect & publish retained `state` | Recovered | Gateway + broker log | NOT RUN |
| TC-024 | SYS-NFR-007 | System restart (ESP32 + Pi reboot) | FI | P0 | Lamp was `ON` | Reboot ESP32; reboot Pi | 1. Reboot ESP32 2. Verify boot state `OFF` (ADR-018) 3. Reboot Pi 4. Verify systemd startup order | ESP32 boots `OFF` and publishes retained `state`; Website updates; Pi starts in order with Access Controller fail-closed until FaceService healthy | Clean state | Hardware boot logs | NOT RUN |
| TC-025 | SYS-FR-009, SYS-FR-020, WEB-FR-019 | Registered active face recognition (accepted) | EP | P0 | Active face user enrolled on Pi | Live face of registered user (or stub labelled `SIM` before Phase 5) | 1. Present registered user to Pi camera 2. Inspect `accessEvents` & `/access` | Event records `recognition=ACCEPTED`, `authorization=GRANTED`, `actuator` actual result (`UNAVAILABLE` if no hw), `doorState=UNKNOWN` (if no feedback) | Event persisted | Gateway + DB + UI log | NOT RUN |
| TC-026 | SYS-FR-009, SYS-FR-013, WEB-FR-013 | Unknown face rejection & cooldown alert | EP, BVA | P0 | FaceService running | Unregistered person ×5 consecutive rejects | 1. Present unregistered person 5 times | Each event `recognition=REJECTED`, `authorization=DENIED`, `actuator=NOT_ATTEMPTED`; cooldown event & `UNKNOWN_PERSON` notification created | Cooldown active | Gateway + UI log | NOT RUN |
| TC-027 | SYS-FR-011, WEB-FR-016 | Inactive face user activation/deactivation | ST | P0 | Active face user | ADMIN sets `active=false`, then presents face | 1. Call `OP-FACE-003(false)` 2. Wait for Pi confirmation 3. Present user to camera | Status changes to `INACTIVE` only after Pi confirms; recognition yields `reason=inactive`, `authorization=DENIED` | User inactive | Gateway + UI log | NOT RUN |
| TC-028 | SYS-FR-010, WEB-FR-014, WEB-FR-015, SEC-016 | Face enrollment request – success (Pi-confirmed) | ST | P0 | ADMIN signed in; Pi & FaceService running | `displayName`, `consentConfirmed=true` | 1. Submit enrollment wizard 2. Complete poses at Pi camera | Request progresses to `COMPLETED`; user becomes `ACTIVE` only after Pi confirmation; `consentRecordedAt` & audit entry stored | User active | Gateway + DB + UI log | NOT RUN |
| TC-029 | SYS-FR-010, WEB-FR-015 | Face enrollment request – failure & cancel | ST, EG | P0 | ADMIN signed in | Low quality / duplicate / timeout / cancel | 1. Trigger enrollment failure (e.g. timeout) 2. Trigger cancel while `QUEUED` | User never becomes `ACTIVE`; `failureReason` shown clearly | No phantom active user | Integration + UI log | NOT RUN |
| TC-030 | SYS-FR-012, WEB-FR-017 | Face data deletion – Pi-confirmed & failure handling | ST, FI | P0 | Enrolled face user | Typed confirmation name; also simulate Pi verify failure | 1. Request deletion 2. Verify `PENDING_DELETION` 3. Pi deletes & verifies 4. Repeat with simulated verify failure | Cloud record removed only after Pi confirms; on verify failure record remains `PENDING_DELETION` + alert raised | Data removed on success | Gateway + DB + UI log | NOT RUN |
| TC-031 | SYS-NFR-004, SEC-006 | Biometric privacy exclusion across all boundaries | EG, EP | P0 | Schemas, rules, gateway filter active | Payloads containing `image`, `photo`, `embedding`, `vector`, `template`, `faceData` | 1. Submit payloads to schema validator, RTDB rules, gateway filter 2. Scan all logs/DB after TC-028 | All forbidden keys rejected at every boundary; zero matches in DB/MQTT/logs | Clean | Contract + rules + scan log | NOT RUN |
| TC-032 | SYS-FR-017, SYS-FR-018, SEC-007, WEB-FR-013 | Remote door unlock exclusion & UNKNOWN door state | EG, EP | P0 | System running, no door feedback hw | Attempt `OP-CMD-001` on `door-01` or action `UNLOCK`; inspect UI & automation | 1. Call API with `door-01` / `UNLOCK` 2. Inspect Security Center & Automation UI | Rejected `ACTION_FORBIDDEN_MVP`; no unlock control in UI; door shows `UNKNOWN` | No actuation | API + UI + inspection log | NOT RUN |
| TC-033 | SEC-014 | Fail-closed when FaceService crashes | FI | P0 | Pi running | Kill FaceService process | 1. Stop FaceService 2. Observe Access Controller & Diagnostics | No actuator command issued; `FACESERVICE_DOWN` event; Face management actions disabled in UI | Fail-closed verified | Gateway + UI log | NOT RUN |
| TC-034 | SEC-015 | Facial presentation attack (printed photo / phone screen) | EG | P0 | Trained FaceService on Pi | Printed photo + phone screen of enrolled user (≥ 20 trials each) | 1. Present photo/screen to camera 2. Record acceptance rate | Actual spoof acceptance rate reported; if anti-spoofing unvalidated, deployment remains `RESTRICTED` | Report recorded | Hardware test report | NOT RUN |
| TC-035 | SEC-021 | Physical emergency egress independence | FI | P0 | Door hardware installed (ADR-005) | Power/network/Pi off | 1. Power off Pi, ESP32, router 2. Operate mechanical egress from inside | Door opens mechanically from inside without software or power | Safety verified | Hardware inspection + photo | NOT RUN |
| TC-036 | SYS-NFR-005, SEC-005 | Credential & secret scan on repo and build output | EP | P0 | Built `dist/` and git repo | `gitleaks` + grep patterns (`private_key`, `service_account`, `BEGIN PRIVATE`) | 1. Run secret scan on repo and `dist/` | Zero secrets found | Clean | CI scan log | NOT RUN |
| TC-037 | SYS-NFR-006, SEC-008 | MQTT broker authentication, ACL and WAN isolation | EP, EG | P0 | Mosquitto running on Pi | Anonymous connect; `node-1` publishing to `node-2`/`gw/#`; external port scan | 1. Attempt anonymous connect 2. Attempt cross-topic publish/sub 3. Port scan public IP 1883/8883 | Anonymous refused; ACL denies cross-topic; external ports closed | Broker hardened | Broker + scan log | NOT RUN |
| TC-038 | SEC-009 | Gateway least-privilege custom token & revocation | EP, ST | P0 | Gateway provisioned | Gateway attempts to read `members`/`auditLogs`; ADMIN revokes credential | 1. Attempt unauthorized read/write with gateway token 2. Revoke gateway credential | Unauthorized paths denied; revoked gateway cannot write | Least privilege | Emulator/rules log | NOT RUN |
| TC-039 | SYS-FR-013, WEB-FR-026, SEC-018 | Notifications lifecycle & PII minimisation | EP | P0 | Users of all roles | Trigger unknown person, offline, command fail | 1. Trigger each event 2. Check notifications per role 3. Mark read | Correct role filtering; unread badge updates; payload contains no biometric/excess PII | Read persisted | Integration + UI log | NOT RUN |
| TC-040 | SYS-FR-015, SYS-FR-022, WEB-FR-023, WEB-FR-028, SEC-013 | Audit logs append-only & system logs filtering | EP, EG | P0 | ADMIN & MEMBER users | Audited actions; client write/delete attempt on `auditLogs` | 1. Perform audited actions 2. Attempt direct edit/delete of `auditLogs` 3. Filter `/logs` | Entries created by Functions; client write/delete denied; tabs respect role | Audit intact | Rules + UI log | NOT RUN |
| TC-041 | WEB-FR-022, SEC-004 | User management & last-ADMIN protection | BVA, ST | P0 | Single ADMIN + 1 MEMBER | Invite user; change role; try demoting/disabling last ADMIN | 1. Invite member 2. Change MEMBER→VIEWER 3. Attempt to demote last ADMIN | Invite & role change succeed + audited; last-ADMIN change rejected `LAST_ADMIN` | One ADMIN remains | Function + UI log | NOT RUN |
| TC-042 | SYS-FR-019, WEB-FR-024, WEB-FR-025 | Automation rules, priority, cooldown, manual override & offline | DT, ST | P1 | Temp→fan & motion→lamp rules | High temp; conflicting rule; manual OFF; WAN down | 1. Trigger temp rule 2. Re-trigger inside cooldown 3. Manual OFF during override 4. Test conflict priority 5. Disconnect WAN | Fires once per cooldown; manual override suppresses rule; higher priority wins; gateway rules run offline; `unlock` unavailable | Consistent state | Gateway + UI log | NOT RUN |
| TC-043 | SYS-FR-020, WEB-FR-019, WEB-FR-020, WEB-FR-021 | Access history search, filter, pagination & CSV export | EP | P0/P1 | ≥ 60 access events | Date, result, user filters; CSV export by ADMIN & MEMBER | 1. Apply combined filters 2. Paginate 3. Export CSV as ADMIN and as MEMBER | Accurate filtering; 4 separate columns; ADMIN CSV has no biometric fields & is audited; MEMBER denied | None | Function + Playwright log | NOT RUN |
| TC-044 | SYS-FR-021, WEB-FR-018, WEB-FR-027 | Honest diagnostics & statistics (no fabricated numbers) | EG | P0 | Firebase provider active; missing optional metrics | Gateway without `cpuTempC`; 0 access events | 1. Open `/diagnostics` and `/faces` | Missing metrics show "Not available"; 0 events shows "No measured data"; stats match `accessEvents` | None | Component + E2E log | NOT RUN |
| TC-045 | SYS-FR-022, WEB-FR-009, WEB-FR-029 | Device command history & settings persistence | EP | P0 | ADMIN and MEMBER | Change locale/theme; ADMIN updates `staleSeconds` (valid & out-of-bounds) | 1. Check `/devices/:id` history 2. Update preferences 3. Update home settings | Preferences persist across reload; out-of-bounds settings rejected | Persisted | Integration + UI log | NOT RUN |
| TC-046 | SYS-CON-007, WEB-FR-030 | DataProvider switching & mock exclusion from prod build | EP | P0 | Vite build config | `VITE_DATA_PROVIDER=mock` in prod build vs dev | 1. Run dev with `mock` (verify "DEMO DATA" banner) 2. Run `vite build` with `mock` | Dev shows banner; prod build fails with error | Clean prod bundle | Build + Playwright log | NOT RUN |
| TC-047 | WEB-FR-031, WEB-FR-032, WEB-FR-033, WEB-NFR-001, WEB-NFR-005, WEB-NFR-008 | UI states, responsive layout, VI/EN parity, themes, a11y & browsers | EP, BVA | P0 | All 15 pages on mock | `360px`, `768px`, `1280px`; Light/Dark; VI/EN; Chromium/Firefox/WebKit | 1. Run i18n key-parity test 2. Run contrast check 3. Run Playwright + axe across pages, viewports, themes, locales | Zero missing keys; contrast ≥ 4.5:1; no horizontal scroll at 360px; zero serious/critical axe issues; all 5 states rendered | Screenshots saved | Vitest + Playwright + axe logs | NOT RUN |
| TC-048 | SEC-012 | XSS sanitisation and CSP header | EG | P0 | Hosting config & UI | `<script>alert(1)</script>` in `displayName` / device name | 1. Submit payload 2. Inspect rendered DOM & response headers | Rejected by charset validation or rendered escaped; CSP header present | No script execution | Playwright + header log | NOT RUN |
| TC-049 | SYS-NFR-001, WEB-NFR-002, WEB-NFR-007 | Performance measurements (command latency, bundle, Lighthouse, listeners) | BVA | P0/P1 | Full stack / built Website | 50 lamp commands; prod bundle; overview page | 1. Measure command round-trip p95 2. Measure initial gzip JS & Lighthouse 3. Count RTDB listeners per page | Actual measured values recorded and compared against targets (p95 ≤ 3s, JS ≤ 300KB, scoped listeners only) | Report saved | Benchmark + Lighthouse logs | NOT RUN |
| TC-050 | SYS-NFR-008, SYS-NFR-010 | Continuous operation soak (1 h FaceService; 24 h system) | FI | P0 | Pi 3B with stable PSU + ESP32 | 1 h & 24 h continuous run | 1. Run continuously, sampling RSS, CPU temp, `vcgencmd get_throttled`, restarts | Zero crashes; FaceService RSS < 300 MB; no unbounded memory growth; throttle flags recorded | Soak logs saved | Soak CSV + summary | NOT RUN |
| TC-051 | SYS-NFR-009, SEC-019 | Data retention pruning | BVA | P1 | Seeded records older/newer than retention | Timestamps at boundary ±1 day | 1. Run scheduled prune Function on emulator | Records older than policy deleted; newer retained | Pruned | Emulator test log | NOT RUN |
| TC-052 | SYS-NFR-011 | Clock synchronization & skew warning | BVA | P0 | Node with skewed clock (+10 s) | Telemetry with skewed `ts` | 1. Publish skewed message | Gateway stamps own receive time and logs `NODE_CLOCK_SKEW` | Warning logged | Gateway unit/integration log | NOT RUN |
| TC-053 | SYS-NFR-012, WEB-NFR-003, WEB-NFR-004, WEB-NFR-006 | Contract tests, TS strict, lint & layer boundaries | EP | P0 | `contracts/` & `src/` | Valid + invalid fixtures; lint rules | 1. Run Ajv & Python `jsonschema` tests 2. Run `tsc --noEmit`, `eslint` (boundaries), unit tests | All valid fixtures pass, invalid fail; zero TS/lint/boundary errors | Clean CI | Vitest + pytest + lint logs | NOT RUN |
| TC-054 | SEC-020 | Dev and Prod environment isolation | EP | P1 | Separate Firebase projects | Dev config vs Prod config | 1. Inspect project IDs 2. Verify dev token rejected by prod | Distinct projects; cross-project token rejected | Isolated | Config inspection + log | NOT RUN |
| TC-055 | SYS-FR-005, SYS-FR-006, SYS-FR-007, WEB-FR-008 | Late & out-of-order acknowledgements and post-TIMEOUT reconciliation | ST, FI | P0 | Lamp online; `ackDeadline=10s` | Late `ack` at 12 s after `TIMEOUT`; out-of-order `ack(v=41)` after `ack(v=42)` | 1. Delay `ack` past `ackDeadline` so command becomes `TIMEOUT`, then deliver `ack` / retained `state` 2. Send `v=41` and `v=42`, deliver `ack(v=42)` then `ack(v=41)` | `TIMEOUT` command stays immutable while `reportedState` reconciles to device truth (`LATE_ACK` logged); stale `ack(v=41)` does NOT overwrite `reportedState(v=42)` (`OUT_OF_ORDER_ACK` logged) | Truth preserved | Integration + UI log | NOT RUN |

## 4.1 System Constraint Verification Matrix (`SYS-CON-001`..`SYS-CON-007`)

| Constraint ID | Verification Method | Verification Criteria | Phase | Status |
|---|---|---|---|---|
| SYS-CON-001 | Inspection | Repo contains Website + shared backend/contracts only; zero Android/iOS source code; `ANDROID_SPEC.md` marked `DEFERRED` | Phase 0 & every gate | PARTIAL (Phase 0 inspected; re-check each gate) |
| SYS-CON-002 | Inspection + Test (`TC-031`) | `face-edge` constraints respected: local CNN/ArcFace/INT8, no pretrained recognition, no cloud biometrics | Phase 0, 5, 8 | NOT RUN (runtime) |
| SYS-CON-003 | Inspection | `D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge\SPEC.md` unmodified (manual `git status` / checksum check by user outside sandbox) | Phase 0 & every gate | UNVERIFIED HASH (agent read-only confirmed) |
| SYS-CON-004 | Inspection | No Firebase deployment or paid billing enabled without explicit ADR-002 approval | Phase 0–2 | PARTIAL (Phase 0 verified; re-check Phase 1–2) |
| SYS-CON-005 | Inspection + Analysis | Schemas and UI reference only confirmed hardware (ESP32-C3, DHT22, PIR, OLED, 12V lamp/fan, MOSFET, Pi 3B, USB camera; door TBD) | Phase 0, 1, 4 | PARTIAL (Phase 0 verified) |
| SYS-CON-006 | Test (`TC-050`) + Analysis | Combined Pi 3B RAM/CPU/thermal/throttled flags measured under concurrent Mosquitto + Gateway + FaceService load | Phase 4, 5, 8 | NOT RUN |
| SYS-CON-007 | Test (`TC-046`) + Inspection | `MockDataProvider` isolated in `src/mocks/`; production build fails if mock mode enabled | Phase 1, 2, 3 | NOT RUN |

## 4.2 Coverage Metrics Definitions (Phase 0 Baseline)
- **Requirements Traceability Coverage:** `96/96` (`100%`) testable requirements (`SYS-FR`, `SYS-NFR`, `WEB-FR`, `WEB-NFR`, `SEC`) mapped to ≥1 Test Case (`TC-001`..`TC-055`); `7/7` (`100%`) `SYS-CON` constraints mapped to explicit verification methods.
- **Requirements Verification Coverage:** `0/96` (`0%`) requirements verified by actual software/hardware execution in Phase 0.
- **Test Execution Coverage:** `0/55` (`0%`) test cases executed (`55/55` `NOT RUN`).
- **Test Pass Rate:** `N/A` (0 executed; `0/55` `PASS`).

## 5. Requirements Traceability Matrix (RTM)

Status of all requirements: `PROPOSED`. Execution status of all linked test cases: `NOT RUN`.

| Req ID | Architecture | Website Module / Page | Data / Interface Contract | Test Cases | Evidence |
|---|---|---|---|---|---|
| SYS-FR-001 | ARCH §4.2, §5.3 | M02, M04 (WEB-P03, P06) | MQTT `telemetry`; DB `sensors`, `telemetryHistory` | TC-008, TC-009 | – (NOT RUN) |
| SYS-FR-002 | ARCH §4.2 | M04, M05 (WEB-P06, P07) | MQTT `motion`; DB `sensors`, `telemetryHistory/motion` | TC-011 | – (NOT RUN) |
| SYS-FR-003 | ARCH §5.1 | M02, M03 (WEB-P03, P04, P05) | API `OP-CMD-001`; MQTT `cmd`/`ack`; DB `devices`, `commands` | TC-013 | – (NOT RUN) |
| SYS-FR-004 | ARCH §5.1 | M02, M03 (WEB-P03, P04, P05) | API `OP-CMD-001`; MQTT `cmd`/`ack`; DB `devices`, `commands` | TC-014 | – (NOT RUN) |
| SYS-FR-005 | ARCH §5.1 | M03 (WEB-P04, P05) | API §5; DB `commands.status` | TC-013, TC-014, TC-015, TC-016, TC-019, TC-055 | – (NOT RUN) |
| SYS-FR-006 | ARCH §5.1 | M02, M03, M04 | DB `devices.desiredState`/`reportedState`/`lastSeen` | TC-013, TC-055 | – (NOT RUN) |
| SYS-FR-007 | ARCH §5.1, §10 | M03 (WEB-P04, P05) | API §7; MQTT §8 | TC-016, TC-017, TC-018, TC-055 | – (NOT RUN) |
| SYS-FR-008 | ARCH §6 | M02, M03, M11 (WEB-P03, P13) | MQTT `status`/`heartbeat`; DB `system`, `devices.connection` | TC-020, TC-021 | – (NOT RUN) |
| SYS-FR-009 | ARCH §7 | M05, M07 (WEB-P07, P09) | MQTT `security/event`; DB `accessEvents` | TC-025, TC-026 | – (NOT RUN) |
| SYS-FR-010 | ARCH §8 | M06 (WEB-P08) | API `OP-FACE-002`; DB `faceUsers`, `faceRequests`; MQTT `face/*` | TC-028, TC-029 | – (NOT RUN) |
| SYS-FR-011 | ARCH §8 | M06 (WEB-P08) | API `OP-FACE-003`; DB `faceUsers`, `faceRequests` | TC-027 | – (NOT RUN) |
| SYS-FR-012 | ARCH §8 | M06 (WEB-P08) | API `OP-FACE-004`; DB `faceUsers`, `faceRequests` | TC-030 | – (NOT RUN) |
| SYS-FR-013 | ARCH §6 | M10 (WEB-P12) | API `OP-NTF-001/002`; DB `notifications` | TC-026, TC-039 | – (NOT RUN) |
| SYS-FR-014 | ARCH §9 | M01, M08 (WEB-P01, P10) | SECURITY §4; DB `members` | TC-005 | – (NOT RUN) |
| SYS-FR-015 | ARCH §9 | M08, M12 (WEB-P10, P14) | API §9; DB `auditLogs` | TC-040 | – (NOT RUN) |
| SYS-FR-016 | ARCH §10 | M05, M07 | MQTT §9; DB `accessEvents` | TC-022 | – (NOT RUN) |
| SYS-FR-017 | ARCH §7 | M05, M09 (WEB-P07, P11) | API §4.1; MQTT §11 | TC-032 | – (NOT RUN) |
| SYS-FR-018 | ARCH §7 | M02, M05 (WEB-P03, P07) | DB `devices` (`DOOR_LOCK`); MQTT `door/status` | TC-032 | – (NOT RUN) |
| SYS-FR-019 | ARCH §11 | M09 (WEB-P11) | API `OP-AUTO-*`; DB `automation` | TC-042 | – (NOT RUN) |
| SYS-FR-020 | ARCH §7 | M07 (WEB-P09) | API `OP-ACC-001/002`; DB `accessEvents` | TC-025, TC-043 | – (NOT RUN) |
| SYS-FR-021 | ARCH §12 | M06, M11 (WEB-P08, P13) | API `OP-DIAG-001`; DB `system` | TC-044 | – (NOT RUN) |
| SYS-FR-022 | ARCH §12 | M03, M12 (WEB-P05, P14) | API `OP-LOG-001`, `OP-CMD-003`, `OP-AUD-001`; DB `systemEvents` | TC-040, TC-045 | – (NOT RUN) |
| SYS-NFR-001 | ARCH §5.1 | M03 | API §5 | TC-049 | – (NOT RUN) |
| SYS-NFR-002 | ARCH §5.1 | M03 | API §5; DB `commands` | TC-015, TC-016 | – (NOT RUN) |
| SYS-NFR-003 | ARCH §5.3 | M02, M04 | DB `sensors.lastSeen`, `homes.profile.settings.staleSeconds` | TC-010 | – (NOT RUN) |
| SYS-NFR-004 | ARCH §8 | M06 | SECURITY §6; all schemas | TC-031 | – (NOT RUN) |
| SYS-NFR-005 | ARCH §2 | All | SECURITY §7 | TC-036 | – (NOT RUN) |
| SYS-NFR-006 | ARCH §3 | Gateway | MQTT §10 | TC-037 | – (NOT RUN) |
| SYS-NFR-007 | ARCH §10 | All | MQTT §9 | TC-022, TC-023, TC-024 | – (NOT RUN) |
| SYS-NFR-008 | ARCH §13 | Gateway | face-edge SPEC | TC-050 | – (NOT RUN) |
| SYS-NFR-009 | ARCH §12 | M04, M12 | DB §3 | TC-051 | – (NOT RUN) |
| SYS-NFR-010 | ARCH §13 | All | System soak | TC-050 | – (NOT RUN) |
| SYS-NFR-011 | ARCH §3 | Gateway, Node | MQTT §12 | TC-052 | – (NOT RUN) |
| SYS-NFR-012 | ARCH §14 | All | `contracts/`, API §10 | TC-053 | – (NOT RUN) |
| SYS-CON-001 | ARCH §4.5 | Website only | – | Inspection (Gate 0) | Phase 0 report |
| SYS-CON-002 | ARCH §4.3 | M06 | face-edge SPEC | TC-031, Inspection | – (NOT RUN) |
| SYS-CON-003 | – | – | face-edge `SPEC.md` | Inspection (Gate 0) | Phase 0 report |
| SYS-CON-004 | ARCH §3 | – | ADR-002 | Inspection (Gate 0) | Phase 0 report |
| SYS-CON-005 | ARCH §4.2 | M02–M05 | DB `devices`/`sensors` | Inspection (Gate 0) | Phase 0 report |
| SYS-CON-006 | ARCH §13 | Gateway | face-edge SPEC | TC-050 | – (NOT RUN) |
| SYS-CON-007 | ARCH §14 | All | `DataProvider` | TC-046 | – (NOT RUN) |
| WEB-FR-001 | ARCH §5.2 | M01 (WEB-P01) | API `OP-AUTH-001` | TC-001, TC-002 | – (NOT RUN) |
| WEB-FR-002 | ARCH §5.2 | M01 (WEB-P01) | API `OP-AUTH-001/002` | TC-004 | – (NOT RUN) |
| WEB-FR-003 | ARCH §5.2 | M01 (WEB-P02) | API `OP-AUTH-003` | TC-003 | – (NOT RUN) |
| WEB-FR-004 | ARCH §9 | M01 | SECURITY §4 | TC-005 | – (NOT RUN) |
| WEB-FR-005 | ARCH §4.1 | M02 (WEB-P03) | DB `sensors`, `devices`, `system`, `accessEvents` | TC-010, TC-020 | – (NOT RUN) |
| WEB-FR-006 | ARCH §5.1 | M02, M03 (WEB-P03, P04) | API `OP-CMD-001` | TC-013, TC-014 | – (NOT RUN) |
| WEB-FR-007 | ARCH §5.1 | M03 (WEB-P04, P05) | DB `devices` | TC-013 | – (NOT RUN) |
| WEB-FR-008 | ARCH §5.1 | M03 (WEB-P04, P05) | API `OP-CMD-002`, §5 | TC-013, TC-015, TC-055 | – (NOT RUN) |
| WEB-FR-009 | ARCH §12 | M03 (WEB-P05) | API `OP-CMD-003` | TC-045 | – (NOT RUN) |
| WEB-FR-010 | ARCH §5.3 | M04 (WEB-P06) | DB `sensors` | TC-008, TC-009, TC-010 | – (NOT RUN) |
| WEB-FR-011 | ARCH §5.3 | M04 (WEB-P06) | API `OP-SEN-002`; DB `telemetryHistory` | TC-012 | – (NOT RUN) |
| WEB-FR-012 | ARCH §4.2 | M04 (WEB-P06) | DB `sensors`, `telemetryHistory/motion` | TC-011 | – (NOT RUN) |
| WEB-FR-013 | ARCH §7 | M05 (WEB-P07) | DB `devices(door-01)`, `accessEvents`, `system/faceService` | TC-026, TC-032 | – (NOT RUN) |
| WEB-FR-014 | ARCH §8 | M06 (WEB-P08) | API `OP-FACE-001`; DB `faceUsers` | TC-028 | – (NOT RUN) |
| WEB-FR-015 | ARCH §8 | M06 (WEB-P08) | API `OP-FACE-002/005/006`; DB `faceRequests` | TC-028, TC-029 | – (NOT RUN) |
| WEB-FR-016 | ARCH §8 | M06 (WEB-P08) | API `OP-FACE-003` | TC-027 | – (NOT RUN) |
| WEB-FR-017 | ARCH §8 | M06 (WEB-P08) | API `OP-FACE-004` | TC-030 | – (NOT RUN) |
| WEB-FR-018 | ARCH §12 | M06 (WEB-P08) | DB `accessEvents`, `system/faceService` | TC-044 | – (NOT RUN) |
| WEB-FR-019 | ARCH §7 | M07 (WEB-P09) | API `OP-ACC-001`; DB `accessEvents` | TC-025, TC-043 | – (NOT RUN) |
| WEB-FR-020 | ARCH §7 | M07 (WEB-P09) | API `OP-ACC-001` | TC-043 | – (NOT RUN) |
| WEB-FR-021 | ARCH §7 | M07 (WEB-P09) | API `OP-ACC-002` | TC-043 | – (NOT RUN) |
| WEB-FR-022 | ARCH §9 | M08 (WEB-P10) | API `OP-USER-001..004`; DB `members` | TC-041 | – (NOT RUN) |
| WEB-FR-023 | ARCH §9 | M08, M12 (WEB-P14) | API `OP-AUD-001`; DB `auditLogs` | TC-040 | – (NOT RUN) |
| WEB-FR-024 | ARCH §11 | M09 (WEB-P11) | API `OP-AUTO-001..004`; DB `automation` | TC-042 | – (NOT RUN) |
| WEB-FR-025 | ARCH §11 | M09 (WEB-P11) | DB `automation` | TC-042 | – (NOT RUN) |
| WEB-FR-026 | ARCH §6 | M10 (WEB-P12) | API `OP-NTF-001/002`; DB `notifications` | TC-039 | – (NOT RUN) |
| WEB-FR-027 | ARCH §12 | M11 (WEB-P13) | API `OP-DIAG-001`; DB `system` | TC-021, TC-044 | – (NOT RUN) |
| WEB-FR-028 | ARCH §12 | M12 (WEB-P14) | API `OP-LOG-001`, `OP-CMD-003`, `OP-AUD-001` | TC-040 | – (NOT RUN) |
| WEB-FR-029 | ARCH §4.1 | M12 (WEB-P15) | API `OP-SET-001`; DB `users`, `homes` | TC-045 | – (NOT RUN) |
| WEB-FR-030 | ARCH §2, §14 | All | `DataProvider` | TC-046 | – (NOT RUN) |
| WEB-FR-031 | ARCH §4.1 | All | UI_DESIGN §9 | TC-047 | – (NOT RUN) |
| WEB-FR-032 | ARCH §4.1 | All | UI_DESIGN §10 | TC-047 | – (NOT RUN) |
| WEB-FR-033 | ARCH §4.1 | All | UI_DESIGN §11 | TC-047 | – (NOT RUN) |
| WEB-NFR-001 | ARCH §4.1 | All | UI_DESIGN §12 | TC-047 | – (NOT RUN) |
| WEB-NFR-002 | ARCH §4.1 | All | Build / Lighthouse | TC-049 | – (NOT RUN) |
| WEB-NFR-003 | ARCH §2 | All | Domain layer | TC-053 | – (NOT RUN) |
| WEB-NFR-004 | ARCH §14 | All | `contracts/` | TC-053 | – (NOT RUN) |
| WEB-NFR-005 | ARCH §4.1 | All | Browser matrix | TC-047 | – (NOT RUN) |
| WEB-NFR-006 | ARCH §2 | All | Layer boundaries | TC-053 | – (NOT RUN) |
| WEB-NFR-007 | ARCH §4.1 | All | DB §8 | TC-049 | – (NOT RUN) |
| WEB-NFR-008 | ARCH §4.1 | All | UI_DESIGN §2 | TC-047 | – (NOT RUN) |
| SEC-001 | ARCH §9 | All | Functions, Rules | TC-001, TC-005 | – (NOT RUN) |
| SEC-002 | ARCH §9 | All | DB §6, Rules | TC-006 | – (NOT RUN) |
| SEC-003 | ARCH §9 | All | App Check | TC-007 | – (NOT RUN) |
| SEC-004 | ARCH §9 | M08 | API `OP-USER-003/004` | TC-004, TC-041 | – (NOT RUN) |
| SEC-005 | ARCH §2 | All | SECURITY §7 | TC-036 | – (NOT RUN) |
| SEC-006 | ARCH §8 | M06 | SECURITY §6; all schemas | TC-031 | – (NOT RUN) |
| SEC-007 | ARCH §7 | M05, M09 | API §4.1; MQTT §11 | TC-032 | – (NOT RUN) |
| SEC-008 | ARCH §3 | Gateway | MQTT §10 | TC-037 | – (NOT RUN) |
| SEC-009 | ARCH §9 | Gateway | API `OP-GW-*`; DB §6 | TC-038 | – (NOT RUN) |
| SEC-010 | ARCH §5.1 | M03 | API §7; MQTT §8 | TC-016, TC-017 | – (NOT RUN) |
| SEC-011 | ARCH §5.2 | M01 | SECURITY §3, §10 | TC-002 | – (NOT RUN) |
| SEC-012 | ARCH §4.1 | All | SECURITY §10 | TC-048 | – (NOT RUN) |
| SEC-013 | ARCH §9 | M08, M12 | DB `auditLogs` | TC-040 | – (NOT RUN) |
| SEC-014 | ARCH §7 | Gateway | Access Controller | TC-033 | – (NOT RUN) |
| SEC-015 | ARCH §7 | M06 | ADR-013 | TC-034 | – (NOT RUN) |
| SEC-016 | ARCH §8 | M06 | API `OP-FACE-002` | TC-028 | – (NOT RUN) |
| SEC-017 | ARCH §5.2 | M01 | SECURITY §9 | TC-004 | – (NOT RUN) |
| SEC-018 | ARCH §6 | M10 | DB `notifications` | TC-039 | – (NOT RUN) |
| SEC-019 | ARCH §12 | M12 | DB §3 | TC-051 | – (NOT RUN) |
| SEC-020 | ARCH §3 | All | ADR-019 | TC-054 | – (NOT RUN) |
| SEC-021 | ARCH §7 | Door hardware | SECURITY §12 | TC-035 | – (NOT RUN) |
