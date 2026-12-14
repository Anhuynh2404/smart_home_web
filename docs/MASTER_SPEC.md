# MASTER SPEC – Smart Home IoT Website

| Field | Value |
|---|---|
| Project | Smart Home IoT – Smart Home Management Website |
| Version | V0.2-dev (Phase 1 — UI Design System & Project Foundation; Baseline approved at V0.1.1-dev) |
| Phase | PHASE 1 – UI Design System & Project Foundation |
| Document status | **PHASE 0 BASELINE APPROVED (Gate 0 PASS — 2026-12-14)** for Phase 1 scope; ADRs `ADR-001`, `ADR-003`, `ADR-011`, `ADR-021` APPROVED, `ADR-004` confirmed DEFERRED; all other ADRs remain PROPOSED/DEFERRED |
| Development platform | Google Antigravity (Website + shared backend) |
| Scope | **WEBSITE ONLY.** Android/iOS/native work is out of scope (see [ANDROID_SPEC.md](ANDROID_SPEC.md), status DEFERRED) |

Status labels used everywhere: **CONFIRMED** (stated by user or observed in the workspace), **PROPOSED** (my proposal, not decided), **TBD** (information missing), **CONFLICT** (two sources disagree), **BLOCKED** (cannot proceed/verify without external input).

Document map: [SYSTEM_ARCHITECTURE](SYSTEM_ARCHITECTURE.md) · [WEBSITE_SPEC](WEBSITE_SPEC.md) · [UI_DESIGN_SYSTEM](UI_DESIGN_SYSTEM.md) · [DATABASE_SCHEMA](DATABASE_SCHEMA.md) · [API_CONTRACT](API_CONTRACT.md) · [MQTT_PROTOCOL](MQTT_PROTOCOL.md) · [SECURITY_SPEC](SECURITY_SPEC.md) · [TEST_PLAN](TEST_PLAN.md) · [AGENTS](../AGENTS.md) · [ANDROID_SPEC (DEFERRED)](ANDROID_SPEC.md)

Document hierarchy (on disagreement the higher one wins): MASTER_SPEC → SECURITY_SPEC → DATABASE_SCHEMA / API_CONTRACT / MQTT_PROTOCOL → SYSTEM_ARCHITECTURE → WEBSITE_SPEC → UI_DESIGN_SYSTEM → TEST_PLAN. The facial recognition `SPEC.md` is an external, read-only contract that outranks everything for face-module behaviour.

## 1. Project overview

An IoT Smart Home with edge-based facial recognition. The Website is a management center for monitoring, device control, security monitoring, face-user management, access history, user management, automation, notifications, diagnostics, logs and settings. Backend (Firebase) and data contracts are designed to be reusable by a future Android app, which is **not** built now.

## 2. Business objectives

| ID | Objective | Status |
|---|---|---|
| BO-1 | Monitor temperature, humidity, motion and device state in near real time | PROPOSED |
| BO-2 | Control lamp and fan remotely with honest feedback (no false success) | PROPOSED |
| BO-3 | Manage authorized face users without any biometric data leaving the Raspberry Pi | PROPOSED |
| BO-4 | Provide traceable security/access history | PROPOSED |
| BO-5 | Provide a verifiable, evidence-based engineering deliverable (graduation project) | CONFIRMED (per face-edge SPEC context) |

## 3. Stakeholders

| Stakeholder | Interest |
|---|---|
| Homeowner / ADMIN | Full control, face management, users |
| Family member / MEMBER | Daily control and monitoring |
| Viewer / VIEWER | Read-only monitoring |
| Project author (student) | Defensible, evidence-based results |
| Face module owner (face-edge) | Integration without spec change |
| Future Android developer (Google AI Studio) | Reusable backend/contracts |

## 4. Workspace analysis (evidence, 2026-12-13)

| # | Finding | Status | Evidence |
|---|---|---|---|
| W-01 | `smart_home_web` contained no source code or documents before Phase 0 (an earlier v0.1 document set from this engagement is superseded by this baseline). No `package.json`, no `src/`. | CONFIRMED | directory listing |
| W-02 | Facial recognition `SPEC.md` at `D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge\SPEC.md` (326 lines, Vietnamese) read completely. | CONFIRMED | file read |
| W-03 | Second `SPEC.md` at `D:\anhc_ws\Smart_Home_AI_Ws\SPEC.md` exists but **access denied**; classified as **OPTIONAL** external reference (does not block Website Phase 1/2 because Website scope and hardware are defined in user prompts). | **BLOCKED (non-blocking for Phase 1)** | PermissionDenied |
| W-04 | face-edge implements only Phase 0 artifacts: `src/common/preprocess.py`, `src/models/backbone.py`, `src/export/*`, `src/pi/{benchmark,check_environment,verify_runtime}.py`, `tests/test_phase0.py`. **Absent:** `face_service.py`, `enroll.py`, `matcher.py`, `calibrate_threshold.py`, trained weights. | CONFIRMED | file listing |
| W-05 | face-edge design log: random-weight networks "not usable for access control"; no unlocking code. README: "Gate 0 PENDING". | CONFIRMED | `README.md`, `docs/design_log.md` |
| W-06 | face-edge `reports/pi_benchmark_20261128T143606495175Z/summary.csv`: 18 TFLite 2.14.0 rows on synthetic input; `throttled=0x50005` before and after every row (under-voltage and throttling flags set). Other benchmark folders (ORT) exist but were not analysed. These are network-only synthetic timings, **not** system performance. | CONFIRMED (file); not valid as system metric | `summary.csv` |
| W-07 | Hardware list (XIAO ESP32-C3, DHT22, HC-SR501, SSD1306, 12 V lamp, 12 V fan, MOSFET, Pi 3B, USB camera) | CONFIRMED (user statement; not physically inspected) | user prompt |
| W-08 | Door lock actuator model, wiring, position/lock feedback sensor | **TBD** | user prompt |
| W-09 | No ESP32 firmware, Python gateway, Mosquitto config, Firebase project, Android project found. | CONFIRMED (absent) | listing |
| W-10 | Dev machine: Node 24.21.0, npm 11.19.0; `firebase-tools` installed but not runnable in the agent sandbox (EPERM on config store) → version UNVERIFIED; **Java not found** → Emulator Suite BLOCKED. | CONFIRMED | command output |
| W-11 | Firebase Cloud Functions requires the paid Blaze plan (to re-verify at decision time); the project forbids enabling paid billing without approval. | CONFLICT (see ADR-002) | Firebase pricing model |
| W-12 | FaceService is documented as **offline** ("does not use the network"), but enrollment/deletion must be confirmed to the cloud. | CONFLICT → resolved by PROPOSED Face Adapter (ADR-009) | face-edge SPEC "Giao diện module" |
| W-13 | face-edge `enroll(user_id)` is blocking and returns `EnrollResult`; `delete_user()` returns `None`; no progress or status hook exists. | CONFLICT with Website need for progress/confirmation → ISSUE-04 | face-edge SPEC |
| W-14 | face-edge keypad scope question is open in its own SPEC. | TBD (out of scope here) | face-edge SPEC last line |
| W-15 | Internal conflict in `face-edge/SPEC.md` (`CONFLICT-FE-01`): line 203 selects `T_margin` on the test set ("tập kiểm thử"), contradicting line 239 which forbids using the test set for threshold selection. Original SPEC preserved unchanged; recommended resolution: calibrate both `T_accept` and `T_margin` strictly on a dedicated calibration/validation split. | **CONFLICT** | `face-edge/SPEC.md` L203 vs L239; `design_log.md` L9 |

## 5. System scope

### 5.1 In scope (Website MVP, P0)
Authentication, overview dashboard, lamp/fan control with command lifecycle, environmental monitoring (DHT22, PIR), security center, face-user **metadata** management with Pi-confirmed enrollment/deletion/activation, access history, role-based user management, notifications (in-app), diagnostics, event/command/audit logs, settings, vi/en, light/dark, responsive layout.

### 5.2 In scope as enhancement (P1)
Automation rules (temperature→fan, motion→lamp, schedules), history export, browser web-push notifications.

### 5.3 Out of scope
- Android/iOS applications (DEFERRED, backend kept reusable).
- **Remote door unlocking** (no API, UI, automation action, MQTT mapping) – SYS-FR-017.
- Any face image/embedding transport or storage in cloud/MQTT/logs.
- Facial recognition in the browser, model training, FaceService redesign.
- Additional hardware not listed in §4 (W-07). OLED content is rendered locally by firmware; the Website does not manage it (TBD).
- Keypad, multi-home UI, paid services.

## 6. Constraints

| ID | Constraint | Source | Verification |
|---|---|---|---|
| SYS-CON-001 | Development scope is Website + shared backend design only. | User prompt §2 | Inspection |
| SYS-CON-002 | Face module constraints (custom CNN, ArcFace, INT8, no pretrained, local encrypted embeddings, no cloud upload, offline capable) are inherited unchanged. | face-edge SPEC | Inspection |
| SYS-CON-003 | The original face-edge SPEC.md must not be modified. | User prompt | Inspection (git status in face-edge) |
| SYS-CON-004 | No paid billing or deployed cloud infrastructure during Phase 0–2; billing decisions need user approval (ADR-002). | User prompt | Inspection |
| SYS-CON-005 | Only hardware in §4 may be assumed. | User prompt | Inspection |
| SYS-CON-006 | Raspberry Pi 3B: 4× Cortex-A53, 1 GB RAM, no GPU; shared by Mosquitto, gateway and FaceService. | face-edge SPEC | Measurement (Phase 4/5) |
| SYS-CON-007 | Mock data must be separable from production data. | User prompt §6 | Test (TC-046) |

## 7. Assumptions and dependencies

| ID | Item | Status |
|---|---|---|
| AS-01 | Single home (data is `homeId`-scoped so multi-home remains possible). | PROPOSED |
| AS-02 | ESP32-C3 node controls lamp and fan through MOSFET channels, reads DHT22 and PIR, drives the OLED locally. | PROPOSED (wiring TBD) |
| AS-03 | Pi runs Mosquitto, Python gateway (Cloud Bridge, Access Controller, Face Adapter) and FaceService. | PROPOSED |
| AS-04 | Home network allows outbound HTTPS/WSS from the Pi to Firebase. | PROPOSED |
| AS-05 | Region of Realtime Database decided by user (permanent). | TBD |
| DEP-01 | Trained, accepted FaceService with enrollment/matching/threshold calibration (face-edge Phases 1–4). | BLOCKED (not delivered) |
| DEP-02 | FaceService hooks: enroll progress, defined delete result, status/metrics (ISSUE-04). | TBD (needs face-edge owner) |
| DEP-03 | Door lock actuator and position feedback hardware (ADR-005, ADR-006). | TBD |
| DEP-04 | JDK installed for Emulator Suite. | BLOCKED |
| DEP-05 | Stable Pi power supply (benchmark under-voltage flags). | TBD (user action) |

## 8. Requirement conventions

Priority: **P0** mandatory MVP · **P1** enhancement · **P2** future. Approval status: every requirement is **PROPOSED** until the user approves the baseline. Verification: Test / Inspection / Analysis / Demonstration. "Related TC" is populated from [TEST_PLAN](TEST_PLAN.md) and verified by `tools/docs-check/verify-docs.mjs`. "Trace" = Architecture reference · Data/Interface contract. Website requirements are in [WEBSITE_SPEC](WEBSITE_SPEC.md), security in [SECURITY_SPEC](SECURITY_SPEC.md).

Traceability chain: SYS requirement → WEB/SEC requirement (Source column) → Architecture section → Website module/page → Data contract (DB/API/MQTT) → TC → evidence (see RTM in TEST_PLAN).

### 8.1 System functional requirements

| ID | Description | Source | Pri | Acceptance criteria | Module | Verification | Trace | Related TC | Approval |
|---|---|---|---|---|---|---|---|---|---|
| SYS-FR-001 | The ESP32 node shall sample the DHT22 and publish temperature (°C) and relative humidity (%) every sample interval (default 10 s, PROPOSED); each reading carries a quality flag. | Prompt §7 M04; hardware list | P0 | Reading reaches the Website within 2 sample intervals in normal conditions; reading outside DHT22 range or NaN is stored with quality INVALID and excluded from charts. | M02, M04 | Test | ARCH §4.2 · MQTT telemetry, DB sensors, DB telemetryHistory | <!--tc-->TC-008, TC-009<!--/tc--> | PROPOSED |
| SYS-FR-002 | The ESP32 node shall publish a motion event on each PIR state change (MOTION/CLEAR) with debounce. | Prompt §7 M04 | P0 | Each change appears in Security Center and sensor state within 5 s (PROPOSED target); no more than one event per debounce window. | M04, M05 | Test | ARCH §4.2 · MQTT motion, DB sensors | <!--tc-->TC-011<!--/tc--> | PROPOSED |
| SYS-FR-003 | An authorized user shall be able to request lamp ON/OFF. | Prompt §7 M03 | P0 | Request creates a command with a unique ID; reportedState.power changes only after a valid device acknowledgement; UI shows SUCCESS only after that. | M02, M03 | Test | ARCH §5.1 · API OP-CMD-001, MQTT cmd/ack, DB devices, DB commands | <!--tc-->TC-013<!--/tc--> | PROPOSED |
| SYS-FR-004 | An authorized user shall be able to request fan ON/OFF. | Prompt §7 M03 | P0 | Same as SYS-FR-003 for the fan device. | M02, M03 | Test | ARCH §5.1 · API OP-CMD-001 | <!--tc-->TC-014<!--/tc--> | PROPOSED |
| SYS-FR-005 | Every command shall follow the lifecycle PENDING→SENT→SUCCESS/FAILED/TIMEOUT/EXPIRED with only the transitions defined in API_CONTRACT §5; terminal states are immutable. | Prompt §10 | P0 | Invalid transitions are rejected by backend rules/functions; each transition recorded with timestamp. | M03 | Test | ARCH §5.1 · API §5, DB commands.status | <!--tc-->TC-013, TC-014, TC-015, TC-016, TC-019, TC-055<!--/tc--> | PROPOSED |
| SYS-FR-006 | The system shall keep desiredState (requested) and reportedState (device-confirmed) separate and expose freshness (lastSeen, updatedAt). | Prompt §7 M03, §10 | P0 | UI can show requested vs reported; stale if now − lastSeen > staleThreshold (SYS-NFR-003); reportedState written only by the gateway. | M02–M04 | Test | ARCH §5.1 · DB devices, DB sensors | <!--tc-->TC-013, TC-055<!--/tc--> | PROPOSED |
| SYS-FR-007 | Duplicate, concurrent and expired commands shall not cause unintended actuation. | Prompt §10 | P0 | Same clientRequestId → one command; redelivered commandId → executed once; command past expiresAt never executed; concurrent requests resolved latest-wins with older marked FAILED (SUPERSEDED). | M03 | Test | ARCH §5.1 · API OP-CMD-001, MQTT duplicate handling | <!--tc-->TC-016, TC-017, TC-018, TC-055<!--/tc--> | PROPOSED |
| SYS-FR-008 | The system shall track ONLINE/OFFLINE/UNKNOWN connection state for the ESP32 node and Raspberry Pi gateway using MQTT LWT and heartbeats. | Prompt §7 M02, M11 | P0 | OFFLINE is shown within 3 heartbeat intervals of silence (PROPOSED); commands to OFFLINE targets fail fast with DEVICE_OFFLINE. | M02, M03, M11 | Test | ARCH §6 · MQTT status/heartbeat, DB system | <!--tc-->TC-020, TC-021<!--/tc--> | PROPOSED |
| SYS-FR-009 | A door-access event shall record five independent facts: (1) facial recognition decision, (2) access authorization decision, (3) actuator execution result, (4) physical door position, and (5) physical lock state. | Prompt §4; face-edge Decision | P0 | No single "success" flag exists; recognition ACCEPTED with actuator UNAVAILABLE, door position UNKNOWN, and lock state UNKNOWN is displayed as five distinct fields. | M05, M07 | Test | ARCH §7 · DB accessEvents, MQTT security/event | <!--tc-->TC-025, TC-026<!--/tc--> | PROPOSED |
| SYS-FR-010 | Face enrollment shall be requested from the Website but performed locally with the Pi camera; the user becomes ACTIVE only after Pi confirmation. | Prompt §4, §7 M06 | P0 | Request shows QUEUED→AWAITING_SUBJECT→IN_PROGRESS→COMPLETED/FAILED; no image/embedding fields exist; failure reason shown. | M06 | Test | ARCH §8 · API OP-FACE-002, DB faceRequests, DB faceUsers, MQTT face/cmd | <!--tc-->TC-028, TC-029<!--/tc--> | PROPOSED |
| SYS-FR-011 | An ADMIN shall be able to activate/deactivate a face user; the change is effective only after Pi confirmation; an INACTIVE user is rejected by FaceService. | Prompt §7 M06 | P0 | faceUsers.status changes only on gateway confirmation; recognition of an INACTIVE user yields reason inactive. | M06 | Test | ARCH §8 · API OP-FACE-003 | <!--tc-->TC-027<!--/tc--> | PROPOSED |
| SYS-FR-012 | An ADMIN shall be able to request deletion of a face user's data; deletion is complete only after Pi verification. | Prompt §7 M06 | P0 | Status PENDING_DELETION until Pi confirms; cloud record removed after confirmation; failure keeps record and raises an alert. | M06 | Test | ARCH §8 · API OP-FACE-004 | <!--tc-->TC-030<!--/tc--> | PROPOSED |
| SYS-FR-013 | The system shall create in-app notifications for security alerts, unknown-person events, device disconnection, command failures and system warnings, with read/unread state. | Prompt §7 M10 | P0 | Each trigger produces one notification per recipient according to role rules; no biometric data and no PII beyond display name. | M10 | Test | ARCH §6 · DB notifications, API OP-NTF-001 | <!--tc-->TC-026, TC-039<!--/tc--> | PROPOSED |
| SYS-FR-014 | Roles ADMIN, MEMBER, VIEWER shall be enforced by the backend per the matrix in SECURITY_SPEC §4. | Prompt §7 M08 | P0 | A request by a role without permission is rejected by Functions/Rules independent of the UI. | M01, M08 | Test | ARCH §9 · SECURITY §4, DB members | <!--tc-->TC-005<!--/tc--> | PROPOSED |
| SYS-FR-015 | Security-relevant and administrative actions shall be written to an append-only audit log. | Prompt §7 M08, M12 | P0 | Each action in API_CONTRACT §9 yields one auditLogs entry with actor, action, target, outcome; clients cannot edit entries. | M08, M12 | Test | ARCH §9 · DB auditLogs | <!--tc-->TC-040<!--/tc--> | PROPOSED |
| SYS-FR-016 | Local recognition, local access decision and local MQTT control shall continue without Internet; resulting events shall be buffered and synchronized idempotently on reconnection. | Prompt §4 | P0 | With WAN down, Decision events are produced and stored locally; after reconnect each appears once (keyed by eventId). | M05, M07 | Test | ARCH §10 · MQTT offline buffering | <!--tc-->TC-022<!--/tc--> | PROPOSED |
| SYS-FR-017 | Remote door unlocking shall not exist in the MVP (no API, UI, automation action, MQTT mapping). | Prompt §7 M05 | P0 | No operation, schema action or topic can cause unlock from the cloud; attempts return ACTION_FORBIDDEN_MVP. | M05 | Test + Inspection | ARCH §7 · API §4 · MQTT door | <!--tc-->TC-032<!--/tc--> | PROPOSED |
| SYS-FR-018 | Door lock status shall be shown as LOCKED/UNLOCKED/UNKNOWN and position CLOSED/OPEN/UNKNOWN from feedback only; absent feedback → UNKNOWN. | Prompt §7 M02, M05 | P0 | With no feedback hardware the Website shows UNKNOWN and never infers state from recognition. | M02, M05 | Test | ARCH §7 · DB devices (DOOR_LOCK), MQTT door/status | <!--tc-->TC-032<!--/tc--> | PROPOSED |
| SYS-FR-019 | The system shall support automation rules (temperature→fan, motion→lamp, schedule) with priority, cooldown, manual override and defined offline behaviour. | Prompt §7 M09 | P1 | Rule fires once per cooldown; manual command suppresses rule for the override period; behaviour when offline matches ADR-014. | M09 | Test | ARCH §11 · DB automation | <!--tc-->TC-042<!--/tc--> | PROPOSED |
| SYS-FR-020 | Every recognition decision shall be stored as an access event retrievable with search/filter/pagination. | Prompt §7 M07 | P0 | Event contains the four facts of SYS-FR-009, user reference, timestamp, event ID; no image/embedding. | M07 | Test | ARCH §7 · DB accessEvents, API OP-ACC-001 | <!--tc-->TC-025, TC-043<!--/tc--> | PROPOSED |
| SYS-FR-021 | Diagnostics shall show only measured values reported by components; unsupported values show "Not available". | Prompt §7 M11 | P0 | No hard-coded or simulated number appears when the Firebase provider is active. | M11 | Test | ARCH §12 · DB system, API OP-DIAG-001 | <!--tc-->TC-044<!--/tc--> | PROPOSED |
| SYS-FR-022 | System events, command history and audit logs shall be viewable by authorized roles. | Prompt §7 M12 | P0 | Filterable lists with time range; audit logs ADMIN-only. | M12 | Test | ARCH §12 · DB systemEvents, DB commands, DB auditLogs | <!--tc-->TC-040, TC-045<!--/tc--> | PROPOSED |

### 8.2 System non-functional requirements

| ID | Description | Source | Pri | Acceptance criteria | Module | Verification | Trace | Related TC | Approval |
|---|---|---|---|---|---|---|---|---|---|
| SYS-NFR-001 | Command round-trip latency (request → SUCCESS visible in UI) on a healthy network. | Prompt §7 M03 | P0 | Target (PROPOSED): p95 ≤ 3 s over ≥ 50 commands; value is **measured and reported**, not assumed. | M03 | Test (measurement) | ARCH §5.1 · API §5 | <!--tc-->TC-049<!--/tc--> | PROPOSED |
| SYS-NFR-002 | Command timing defaults: ttl 15 s, ackDeadline 10 s, configurable 3–60 s. | Prompt §10 | P0 | A command without ack by ackDeadline becomes TIMEOUT; an unsent command past expiresAt becomes EXPIRED. | M03 | Test | API §5 · DB commands | <!--tc-->TC-015, TC-016<!--/tc--> | PROPOSED |
| SYS-NFR-003 | Data is STALE when now − lastSeen > 3 × sampleInterval (default 30 s). | Prompt §7 M04 | P0 | Stale badge appears at threshold and clears on fresh data. | M02, M04 | Test | DB sensors.lastSeen, DB homes.settings.staleSeconds | <!--tc-->TC-010<!--/tc--> | PROPOSED |
| SYS-NFR-004 | No face image, embedding or field named image/photo/embedding/vector/template/faceData shall exist in Firebase, MQTT or logs. | Prompt §4 | P0 | Automated scan of schemas, rules, fixtures, logs finds none; rules reject such keys. | M06 | Test + Inspection | SECURITY §6 · all schemas | <!--tc-->TC-031<!--/tc--> | PROPOSED |
| SYS-NFR-005 | No credentials or service-account material in repo, build output or frontend code. | Prompt §9 | P0 | Secret scan of repo and dist returns zero findings. | all | Test | SECURITY §7 | <!--tc-->TC-036<!--/tc--> | PROPOSED |
| SYS-NFR-006 | The local MQTT broker shall not be reachable from the public Internet. | Prompt §5 | P0 | External port scan of the home public IP shows MQTT ports closed. | Gateway | Test | ARCH §3 · MQTT security | <!--tc-->TC-037<!--/tc--> | PROPOSED |
| SYS-NFR-007 | After WAN, broker or node outage the system shall reconverge without duplicate actuation and show correct state within 60 s of recovery (PROPOSED target). | Prompt §14 | P0 | Measured reconvergence time recorded; zero duplicate actuations. | M02, M03 | Test | ARCH §10 | <!--tc-->TC-022, TC-023, TC-024<!--/tc--> | PROPOSED |
| SYS-NFR-008 | FaceService memory shall stay below 300 MB (inherited face-edge target) and total Pi memory use shall be monitored. | face-edge SPEC | P0 | Peak RSS measured during a 1 h run is reported and compared with the threshold. | Gateway | Test (measurement) | ARCH §13 | <!--tc-->TC-050<!--/tc--> | PROPOSED |
| SYS-NFR-009 | Retention: raw telemetry history 7 d, hourly aggregates 400 d, commands 30 d, system events 90 d, access events 90 d, audit 365 d, notifications 30 d. | ADR-015 | P1 | Scheduled pruning removes data older than policy; verified on emulator clock. | M04, M12 | Test | DB §3 | <!--tc-->TC-051<!--/tc--> | PROPOSED |
| SYS-NFR-010 | Continuous operation for 24 h without crash or unbounded memory growth (face-edge requires ≥ 1 h for its module). | face-edge SPEC; PROPOSED | P0 | Soak log shows no service restart; memory trend reported. | All | Test (measurement) | ARCH §13 | <!--tc-->TC-050<!--/tc--> | PROPOSED |
| SYS-NFR-011 | Component clocks shall be synchronized (NTP); events with implausible clocks are flagged. | Engineering | P0 | Events carry gateway-stamped receive time; node time skew > 5 s raises a warning. | Gateway, Node | Test | MQTT time handling | <!--tc-->TC-052<!--/tc--> | PROPOSED |
| SYS-NFR-012 | API, MQTT and DB payloads shall be derived from one set of JSON Schemas in contracts/. | Prompt §9 | P0 | Contract tests validate fixtures for every message against the schema and mapping tables. | All | Test | ARCH §14 · contracts | <!--tc-->TC-053<!--/tc--> | PROPOSED |

## 9. Priority summary
P0 = all items in §8 except SYS-FR-019 and SYS-NFR-009 (P1). P1 also covers history export, web push. P2 = Android client, multi-home, MFA, OTA.

## 10. Architecture Decision Records

ADRs `ADR-001`, `ADR-003`, `ADR-011`, and `ADR-021` were explicitly **APPROVED** by the user on 2026-12-14 (`WEB-PROMPT-01-001`); `ADR-004` was confirmed **DEFERRED**. All other ADRs remain **PROPOSED** or **DEFERRED**.

| ID | Topic | Options | Recommendation | Rationale / implications | Status |
|---|---|---|---|---|---|
| ADR-001 | Firebase backend (RTDB + Functions + Auth + Hosting) | A Firebase as given; B Firestore; C self-hosted | A (as specified by user) | Matches prompt; RTDB weak query/validation mitigated by bucketed keys + Functions. Security: rules deny-by-default. Cost: see ADR-002. | **APPROVED** (2026-12-14) |
| ADR-002 | Billing / deployment | A Spark plan (no Functions); B Blaze with budget cap; C Emulator-only until approved | **C now**, B later with explicit approval | Phase 0–2 need no cloud. Cloud Functions (authorized command issuing) needs Blaze, conflicting with "no paid billing". Without Functions, backend authorization (SEC-001) cannot be met. **User decision required.** | PROPOSED – approval needed |
| ADR-003 | Website stack (React, TS strict, Vite, Tailwind, shadcn/ui, Recharts, React Router) | as given / alternatives | As given | Matches prompt; shadcn/ui copies components (no runtime dependency). Verify versions in Phase 1. | **APPROVED** (2026-12-14) |
| ADR-004 | Android stack | Defer | DEFERRED | Contracts stay client-agnostic. | DEFERRED (confirmed 2026-12-14) |
| ADR-005 | Door actuator hardware | A relay/strike on ESP32; B servo on Pi GPIO; C TBD | Keep TBD; design interface only (door/actuate BLOCKED) | Hardware unknown; no code before specification. Fail-safe vs fail-secure must satisfy SEC-021. | PROPOSED – approval needed, info TBD |
| ADR-006 | Physical door position/lock feedback | A reed switch + lock-state contact; B none | A strongly recommended; if none → state always UNKNOWN | Without feedback no claim about door state is valid (SYS-FR-018). Adds hardware beyond the known list → user confirmation. | PROPOSED – approval needed |
| ADR-007 | MQTT broker deployment | A Mosquitto on Pi, LAN-only; B cloud broker | A | Keeps control local; no public exposure; resource cost small (to be measured). | PROPOSED |
| ADR-008 | Pi 3B resource budget | A all services on Pi; B gateway on separate host | A, with measured budget (SYS-NFR-008) | 1 GB RAM shared; FaceService ≤ 300 MB target. Needs measurement. | PROPOSED |
| ADR-009 | IoT gateway structure | A single Python service with modules Cloud Bridge / Access Controller / Face Adapter; B separate processes | A (systemd unit, non-root) | Face Adapter is the only component importing FaceService; FaceService stays network-free. Needs DEP-02 hooks. | PROPOSED |
| ADR-010 | Gateway authentication to Firebase | A Admin SDK key on Pi; B custom token via provisioning code | **B** | A leaks full DB access if the Pi is stolen. B needs Functions (ADR-002). | PROPOSED |
| ADR-011 | User roles | ADMIN/MEMBER/VIEWER (as given) | As given; protect last ADMIN | Simple matrix; no OWNER role. | **APPROVED** (2026-12-14) |
| ADR-012 | Face enrollment authorization | A ADMIN request + physical presence + consent record; B any member | A | Biometric enrollment is sensitive; Pi confirms; UI states data stays on Pi. | PROPOSED – approval needed |
| ADR-013 | Presentation-attack protection | A none (restricted deployment); B liveness/IR/second factor | Classify real-door deployment **RESTRICTED** until validated (SEC-015) | face-edge lists spoofing as unmitigated limitation. | PROPOSED – approval needed |
| ADR-014 | Automation execution location | A gateway (offline-capable); B Cloud Functions | A for sensor→actuator rules; B for notifications/schedules | Works without Internet; needs rule sync. | PROPOSED |
| ADR-015 | Telemetry retention & sampling | raw 7 d / hourly 400 d vs shorter | As SYS-NFR-009 | RTDB download cost; revisit after measuring. | PROPOSED |
| ADR-016 | Command timing and performance targets | ttl 15 s / ack 10 s / p95 ≤ 3 s | As SYS-NFR-001/002 | Targets are proposals validated by measurement. | PROPOSED |
| ADR-017 | Offline & reconnection behaviour | queue vs fail-fast | Fail-fast for cloud commands when target OFFLINE; local buffering only for events | Avoids delayed surprise actuation. | PROPOSED |
| ADR-018 | Device startup state | A restore last; B all OFF; C UNKNOWN until reported | Node boots OFF (MOSFET safe), publishes retained state; Website shows UNKNOWN until reported | Prevents unexpected loads on boot. | PROPOSED |
| ADR-019 | Dev/prod isolation | single project vs separate | Separate dev/prod projects; emulator for tests; no prod credentials in dev | Needs Blaze approval for prod. | PROPOSED |
| ADR-020 | Push notifications (FCM) | In-app only vs FCM web push | In-app now; web push P1 | Latest prompt lists no FCM; avoids PII risk. | DEFERRED |
| ADR-021 | Data provider abstraction | Mock + Firebase providers | Adopt DataProvider interface | Lets Phase 2 run without cloud. | **APPROVED** (2026-12-14) |

## 11. Open issues and risks

| ID | Description | Severity | Cause | Impact | Recommendation | Blocking |
|---|---|---|---|---|---|---|
| ISSUE-01 | `Smart_Home_AI_Ws/SPEC.md` unreadable (optional reference) | Low | Permission | Possible supplementary context not reviewed | Grant access or paste if needed; non-blocking for Website Phase 1/2 | Non-blocking |
| ISSUE-02 | Door actuator + feedback hardware unspecified | High | Missing info | Door state, SYS-FR-018, ADR-005/006 | Provide model, wiring, feedback | Phase 4/5 |
| ISSUE-03 | Face module untrained/unbenchmarked; Pi benchmark shows `throttled=0x50005` (under-voltage + CPU throttling) on every run | High | face-edge at Phase 0 + unstable PSU | Real recognition latency/stability unverified; risk of Pi crashes or SQLite corruption under concurrent FaceService + Mosquitto + Gateway load | Complete face-edge Phases 1–4; replace PSU (5V ≥2.5A); require Phase 5 evidence (cleared throttle flags, end-to-end latency, combined RAM/CPU, soak log). Does not block Website UI Phases 1–2. | Phase 5 (non-blocking for Phase 1–2) |
| ISSUE-04 | FaceService interface lacks progress/delete-result/status | High | Spec gap | Enrollment UX and Pi confirmation limited | Ask face-edge owner; do not edit from here | Phase 5 |
| ISSUE-05 | Blaze billing vs "no paid services" | High | Platform rule | No backend authorization in cloud | Decide ADR-002 | Phase 3 |
| ISSUE-06 | JDK missing; firebase CLI unverified in sandbox | Medium | Environment | Emulator Suite tests BLOCKED in Phase 3 (does NOT block Phase 1 UI Foundation or Phase 2 Mock UI) | Install JDK ≥ 11 (21 recommended) before Phase 3; verify CLI | Phase 3 (non-blocking for Phase 1–2) |
| ISSUE-07 | Presentation attacks unmitigated | High | face-edge limitation | Real-door deployment unsafe | RESTRICTED; ADR-013 | Real deployment |
| ISSUE-08 | Emergency egress design not defined | High | Missing hardware spec | Safety | Mechanical override independent of cloud/face (SEC-021) | Door integration |
| ISSUE-09 | face-edge user_id vs cloud faceUserId mapping; 5–10 user cap | Low | Design | Capacity limit | Use faceUserId as user_id; configurable cap | – |
| ISSUE-10 | OLED responsibilities unknown | Low | Missing info | None for web | Treat as local-only | – |
| ISSUE-11 | Browser/OS matrix undefined | Low | Missing | WEB-NFR-005 | Approve proposal | – |
| ISSUE-12 | Region/data-residency choice for RTDB | Medium | Permanent setting | Compliance/latency | User decides before Phase 3 | Phase 3 |
| ISSUE-13 | Biometric/privacy legal duties beyond thesis use | Medium | Compliance | Release | Legal review before public use (not legal advice) | Phase 9 |

## 12. Implementation roadmap (Website + backend)

The **facial-recognition roadmap is separate** (§13). Version tags: Phase 0 V0.1-dev … Phase 9 V1.0-release.

| Phase | Objective | Scope | Dependencies | Deliverables | Entry | Test activities | Acceptance / exit | Risks |
|---|---|---|---|---|---|---|---|---|
| 0 – Website Spec (V0.1-dev) | Baseline specification | 10 docs, verification scripts | – | Docs, tools/docs-check, report | User request | Doc consistency checks | Gate 0 + user approval | ISSUE-01 |
| 1 – UI Design System & Foundation (V0.2-dev) | Scaffold, tokens, app shell, reusable components, shared contracts | Vite/React/TS strict, Tailwind, shadcn/ui, i18n, theme, app shell, reusable components, `contracts/` schemas + fixtures, `DataProvider` & `FaceServiceProvider` interfaces, domain logic, ESLint/Prettier/Vitest/Playwright | Gate 0 approved; required Phase 1 ADRs (`ADR-001`, `ADR-003`, `ADR-011`, `ADR-021`) approved | Scaffold, app shell, design system, reusable components, schemas, fixtures, unit/contract/Playwright smoke tests (see [PHASE_1_PLAN.md](PHASE_1_PLAN.md)) | Gate 0 PASS | Unit, component, contract (Ajv), build, responsive, theme, i18n, Playwright shell smoke | Build/lint/tests pass; tokens vi/en light/dark; zero prod cloud code | Dependency version drift |
| 2 – Website with Mock Data (V0.3-dev) | All 12 modules on mock | Pages WEB-P01…P15, mock provider, state matrix, responsive | Phase 1 | Working UI with mock banner | Gate 1 | Component, Playwright (desktop/tablet/mobile), axe | WEB-FR UI criteria met on mock | Mock-vs-real drift |
| 3 – Firebase Integration (V0.4-dev) | Real auth, RTDB, Functions on emulator | Auth, rules, callables, command state machine, audit; no hardware | Phase 2; ADR-002 for cloud deploy | Functions, rules, Firebase provider | Gate 2 | Rules tests, function tests, emulator E2E, contract tests | SEC-001/002/003 evidence; emulator pass | Billing, JDK |
| 4 – ESP32 & MQTT (V0.5-dev) | Real telemetry/commands | Gateway Cloud Bridge, Mosquitto, firmware interface verification (firmware owner TBD) | Phase 3; hardware | Gateway bridge, broker config, round-trip logs | Gate 3 | Round-trip, LWT, duplicate/expiry, broker hardening, port scan | SYS-FR-001…008 evidence on hardware | Hardware availability |
| 5 – Pi & Face Integration (V0.6-dev) | Face management end-to-end | Face Adapter, Access Controller, enrollment/delete confirmation | Face roadmap F3–F4; DEP-02; ADR-005/006 | Integration, privacy scan evidence | Gate 4 + face module accepted | Enrollment, deletion, fail-closed, privacy scan | SYS-FR-009…012, 016–018; if module not ready → BLOCKED | ISSUE-03/04/07 |
| 6 – Security & User Mgmt (V0.7-dev) | Complete RBAC/user admin | Invite, role change, revocation, brute-force handling | Phase 3 | User management UI + functions | Gate 5 | Decision-table tests, token revocation | SEC-004/011/017 evidence | Claims propagation |
| 7 – Automation & Advanced (V0.8-dev) | Rules engine | Automation CRUD, gateway execution, export | ADR-014 | Automation | Gate 6 | Rule/conflict/offline tests | SYS-FR-019 evidence | Loops/conflicts |
| 8 – System Test & Regression (V0.9-rc) | Full validation | Full TEST_PLAN, soak, security | Phases 1–7 | Reports, defects | Gate 7 | All levels | No open S1/S2; RTM complete | Time |
| 9 – Deploy & Release (V1.0) | Release | Hosting deploy, release notes, rollback | Approvals (ADR-002/012) | Release | Gate 8 | Staging smoke | User sign-off | Billing, privacy |

Security controls (auth, authorization, validation, biometric exclusion) are introduced in the **same phase as the feature** they protect (Phase 3 for auth/rules/commands; Phase 5 for face features) and re-verified in Phases 6 and 8, never deferred to the end.

## 13. Facial recognition roadmap (separate, owned by face-edge; not modified here)

| face-edge phase | Content | Status observed |
|---|---|---|
| 0 | Architecture speed benchmark on Pi | Executed partially; Gate 0 PENDING; throttle flags present |
| 1 | Data preparation | NOT observed |
| 2 | Model training (ArcFace) | NOT observed |
| 3 | INT8 quantization, Pi measurement | NOT observed |
| 4 | Enrollment, matcher, thresholds, FaceService | NOT observed |
| 5 | Evaluation | NOT observed |

Integration dependencies (Website programme → face roadmap): Phase 5 integration needs face-edge Phase 4 (FaceService, Decision) plus DEP-02 hooks. Until then Website Phases 1–4 use a **mock/stub FaceService**, clearly labelled, and results are never presented as face performance.

## 14. Version management
Tag per phase (`V0.1-dev` … `V1.0-release`), `CHANGELOG.md` per gate, `schemaVersion` integer per contract; any contract change needs a doc change + ADR + user approval. Git: `main` protected, short-lived `phase-N/*` branches, conventional commits (see AGENTS.md).

## 15. Phase acceptance gates
Gate N requires: scope delivered, tests executed with evidence in `reports/phase-N/`, defects logged, RTM updated, report in Vietnamese, **explicit user approval**. Gate 0 criteria G0-AC-001…014 are evaluated in `reports/phase-0/REPORT.md` and the final chat report.
