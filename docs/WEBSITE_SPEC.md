# WEBSITE SPEC

Status: DRAFT V0.1.1-dev, **PENDING USER APPROVAL**. Scope: Website only. See [MASTER_SPEC](MASTER_SPEC.md), [SECURITY_SPEC](SECURITY_SPEC.md), [UI_DESIGN_SYSTEM](UI_DESIGN_SYSTEM.md).

## 1. Technology (PROPOSED, ADR-003)

React + TypeScript (strict) + Vite + Tailwind CSS + shadcn/ui + Lucide + Recharts + React Router; react-i18next (`vi` default, `en`); Firebase JS SDK (modular) behind a `DataProvider`; Vitest + React Testing Library + Playwright; Firebase Emulator Suite. Versions are verified at Phase 1; no unnecessary dependencies.

## 2. Layering (maps to the 7-layer architecture in [SYSTEM_ARCHITECTURE](SYSTEM_ARCHITECTURE.md) §2)

| Layer                  | Website content                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Presentation           | `src/features/*/pages`, shadcn/ui components, layout, charts                                                                    |
| Application            | hooks/use-cases (`useSendCommand`, `useDevices`…), view-models, i18n, route guards                                              |
| Domain                 | pure TypeScript: types from `contracts/`, command state machine, freshness (`isStale`), sync-state derivation, role permissions |
| Data access            | `DataProvider` interface; `MockDataProvider`; `FirebaseDataProvider` (RTDB listeners + callable wrappers)                       |
| Cloud backend          | Firebase (outside the web bundle)                                                                                               |
| IoT gateway / Hardware | outside the web bundle                                                                                                          |

Rules: no Firebase imports outside `FirebaseDataProvider`; no business rules in React components; mock provider selected by `VITE_DATA_PROVIDER=mock|firebase`; a production build with `mock` fails; mock UI shows a permanent "DEMO DATA" banner; mock data lives in `src/mocks/` only.

## 3. Roles

ADMIN, MEMBER, VIEWER (permission matrix: SECURITY_SPEC §4). UI hiding is cosmetic; backend decides.

## 4. Page inventory

| Page ID | Route                                   | Module | Title                             |
| ------- | --------------------------------------- | ------ | --------------------------------- |
| WEB-P01 | `/login`                                | M01    | Login                             |
| WEB-P02 | `/forgot-password`                      | M01    | Password recovery                 |
| WEB-P03 | `/`                                     | M02    | Overview dashboard                |
| WEB-P04 | `/devices`                              | M03    | Device control list               |
| WEB-P05 | `/devices/:deviceId`                    | M03    | Device detail and command history |
| WEB-P06 | `/environment`                          | M04    | Environmental monitoring          |
| WEB-P07 | `/security`                             | M05    | Security center                   |
| WEB-P08 | `/faces`                                | M06    | Face recognition management       |
| WEB-P09 | `/access`                               | M07    | Access history                    |
| WEB-P10 | `/users`                                | M08    | User management                   |
| WEB-P11 | `/automation`                           | M09    | Automation                        |
| WEB-P12 | `/notifications`                        | M10    | Notification center               |
| WEB-P13 | `/diagnostics`                          | M11    | System diagnostics                |
| WEB-P14 | `/logs` (tabs: events, commands, audit) | M12    | Logs                              |
| WEB-P15 | `/settings`                             | M12    | Settings                          |

**Global state matrix (all pages, WEB-FR-031):** loading (skeleton), empty (explanatory empty state), error (message key + retry), offline (browser offline banner and "reconnecting" RTDB banner; stale data labelled), permission-denied (friendly notice, no raw Firebase text).

## 5. Requirements

### 5.1 Website functional requirements

| ID         | Description                                                                                                                                                                             | Source                  | Pri | Acceptance criteria                                                                                                                                                                                                                                              | Module   | Verification | Trace                                          | Related TC                                | Approval |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------ | ---------------------------------------------- | ----------------------------------------- | -------- |
| WEB-FR-001 | Users shall log in with email/password and log out.                                                                                                                                     | SYS-FR-014; Prompt M01  | P0  | Valid credentials open `/`; invalid show a generic error; logout clears session and listeners.                                                                                                                                                                   | M01      | Test         | ARCH §5.2 · API OP-AUTH-001 · WEB-P01          | <!--tc-->TC-001, TC-002<!--/tc-->         | PROPOSED |
| WEB-FR-002 | The Website shall manage the session (token refresh, expiry, forced sign-out for disabled accounts).                                                                                    | SEC-017; Prompt M01     | P0  | Expired/revoked session redirects to `/login` with a message; no protected data remains visible.                                                                                                                                                                 | M01      | Test         | ARCH §5.2 · SEC §9 · WEB-P01                   | <!--tc-->TC-004<!--/tc-->                 | PROPOSED |
| WEB-FR-003 | Users shall be able to request a password reset email.                                                                                                                                  | Prompt M01              | P0  | Response is identical for existing and unknown emails (no enumeration).                                                                                                                                                                                          | M01      | Test         | ARCH §5.2 · WEB-P02                            | <!--tc-->TC-003<!--/tc-->                 | PROPOSED |
| WEB-FR-004 | Routes shall be guarded by authentication and role; denied access shows the permission-denied state.                                                                                    | SYS-FR-014; SEC-001     | P0  | Unauthenticated users cannot view protected pages; role-restricted pages show permission-denied; backend also rejects.                                                                                                                                           | M01      | Test         | ARCH §9 · SEC §4                               | <!--tc-->TC-005<!--/tc-->                 | PROPOSED |
| WEB-FR-005 | The overview shall display system status, temperature, humidity, motion, lamp, fan, door lock, ESP32, Raspberry Pi, FaceService status and recent security events, each with freshness. | SYS-FR-001,006,008,018  | P0  | Each tile shows value + state badge; stale/unknown never shown as a normal value.                                                                                                                                                                                | M02      | Test         | ARCH §4.1 · WEB-P03, DB sensors/devices/system | <!--tc-->TC-010, TC-020<!--/tc-->         | PROPOSED |
| WEB-FR-006 | The overview and device list shall provide quick lamp/fan controls.                                                                                                                     | SYS-FR-003,004          | P0  | Control sends one command; button disabled while PENDING; hidden/disabled for VIEWER.                                                                                                                                                                            | M02, M03 | Test         | WEB-P03/P04 · API OP-CMD-001                   | <!--tc-->TC-013, TC-014<!--/tc-->         | PROPOSED |
| WEB-FR-007 | Device cards shall show requested state, reported state, connection state, last communication time and sync state (SYNCED / PENDING / FAILED / UNKNOWN).                                | SYS-FR-006              | P0  | Requested ≠ reported is visible; PENDING indicator persists until terminal command state.                                                                                                                                                                        | M03      | Test         | WEB-P04/P05 · DB devices                       | <!--tc-->TC-013<!--/tc-->                 | PROPOSED |
| WEB-FR-008 | The UI shall present command outcome honestly: PENDING/SENT (waiting), SUCCESS only after acknowledgement, FAILED/TIMEOUT/EXPIRED with reason and retry action.                         | SYS-FR-005,007          | P0  | No success toast before SUCCESS; TIMEOUT shows "no response" and does not claim failure or success of the physical action.                                                                                                                                       | M03      | Test         | WEB-P05 · API OP-CMD-002                       | <!--tc-->TC-013, TC-015, TC-055<!--/tc--> | PROPOSED |
| WEB-FR-009 | Device detail shall list command history for the device.                                                                                                                                | SYS-FR-022              | P0  | List with status, issuer, times, error; paginated.                                                                                                                                                                                                               | M03      | Test         | WEB-P05 · API OP-CMD-003                       | <!--tc-->TC-045<!--/tc-->                 | PROPOSED |
| WEB-FR-010 | Environmental page shall show real-time temperature, humidity, sensor status, stale indicator and invalid-measurement handling.                                                         | SYS-FR-001; SYS-NFR-003 | P0  | INVALID readings not plotted and flagged; STALE badge at threshold.                                                                                                                                                                                              | M04      | Test         | WEB-P06 · DB sensors                           | <!--tc-->TC-008, TC-009, TC-010<!--/tc--> | PROPOSED |
| WEB-FR-011 | Historical charts with time ranges (1 h, 24 h, 7 d, 30 d) shall be provided.                                                                                                            | SYS-NFR-009             | P0  | Range switch refetches; gaps displayed as gaps; 30 d uses hourly aggregates.                                                                                                                                                                                     | M04      | Test         | WEB-P06 · API OP-SEN-002                       | <!--tc-->TC-012<!--/tc-->                 | PROPOSED |
| WEB-FR-012 | PIR motion state and recent motion events shall be displayed.                                                                                                                           | SYS-FR-002              | P0  | Latest state, time since last motion, list of recent events.                                                                                                                                                                                                     | M04      | Test         | WEB-P06                                        | <!--tc-->TC-011<!--/tc-->                 | PROPOSED |
| WEB-FR-013 | Security center shall show door lock status (with UNKNOWN), motion events, FaceService status, accepted/rejected recognition events and security warnings.                              | SYS-FR-009,017,018      | P0  | No unlock control exists anywhere; door status labelled with source and age.                                                                                                                                                                                     | M05      | Test         | ARCH §7 · WEB-P07                              | <!--tc-->TC-026, TC-032<!--/tc-->         | PROPOSED |
| WEB-FR-014 | Face management shall list face users (name, status, sample count, model version, enrolled date) with capacity indicator.                                                               | SYS-FR-010              | P0  | List contains metadata only.                                                                                                                                                                                                                                     | M06      | Test         | WEB-P08 · DB faceUsers                         | <!--tc-->TC-028<!--/tc-->                 | PROPOSED |
| WEB-FR-015 | ADMIN shall create an enrollment request and see its status/result as reported by the Pi (optional pose progress only if exposed by `FaceService` under `DEP-02`).                      | SYS-FR-010              | P0  | States `QUEUED→IN_PROGRESS→COMPLETED/FAILED` (with optional `AWAITING_SUBJECT` / pose steps only when reported by Pi, never fabricated); text "enrollment is performed on the Raspberry Pi camera; face data stays on the Pi"; user ACTIVE only after COMPLETED. | M06      | Test         | WEB-P08 · API OP-FACE-002/006                  | <!--tc-->TC-028, TC-029<!--/tc-->         | PROPOSED |
| WEB-FR-016 | ADMIN shall request activation/deactivation of a face user.                                                                                                                             | SYS-FR-011              | P0  | Status shows pending until confirmed; failure shown.                                                                                                                                                                                                             | M06      | Test         | WEB-P08 · API OP-FACE-003                      | <!--tc-->TC-027<!--/tc-->                 | PROPOSED |
| WEB-FR-017 | ADMIN shall request deletion of face data with typed confirmation; UI shows PENDING_DELETION until Pi confirms.                                                                         | SYS-FR-012              | P0  | Record disappears only after confirmation; failure remains visible.                                                                                                                                                                                              | M06      | Test         | WEB-P08 · API OP-FACE-004                      | <!--tc-->TC-030<!--/tc-->                 | PROPOSED |
| WEB-FR-018 | Recognition statistics and service diagnostics (counts, latency, model version) shall be derived only from stored events/reports; with no data show "No measured data".                 | SYS-FR-021              | P0  | No static accuracy/FAR figures anywhere; statistics reproducible from accessEvents.                                                                                                                                                                              | M06      | Test         | WEB-P08 · DB accessEvents, system              | <!--tc-->TC-044<!--/tc-->                 | PROPOSED |
| WEB-FR-019 | Access history rows shall show event ID, time, user, recognition result, authorization result, actuator result, physical door position and physical lock state as separate columns.     | SYS-FR-009,020          | P0  | Recognition ACCEPTED never rendered as "door opened"; door position and lock state remain UNKNOWN when feedback hardware is absent.                                                                                                                              | M07      | Test         | WEB-P09 · API OP-ACC-001                       | <!--tc-->TC-025, TC-043<!--/tc-->         | PROPOSED |
| WEB-FR-020 | Access history shall support search, filters (date, result, user) and pagination.                                                                                                       | SYS-FR-020              | P0  | Filters combine with AND; page size configurable; empty result state.                                                                                                                                                                                            | M07      | Test         | WEB-P09                                        | <!--tc-->TC-043<!--/tc-->                 | PROPOSED |
| WEB-FR-021 | ADMIN may export access history (CSV) subject to privacy rules.                                                                                                                         | SYS-FR-020              | P1  | Export contains no biometric fields; action audited; denied to MEMBER/VIEWER.                                                                                                                                                                                    | M07      | Test         | WEB-P09 · API OP-ACC-002                       | <!--tc-->TC-043<!--/tc-->                 | PROPOSED |
| WEB-FR-022 | ADMIN shall manage members: list, invite, change role, activate/deactivate; last ADMIN is protected.                                                                                    | SYS-FR-014              | P0  | Role changes take effect on backend immediately; demoting the last ADMIN is rejected.                                                                                                                                                                            | M08      | Test         | WEB-P10 · API OP-USER-001..004                 | <!--tc-->TC-041<!--/tc-->                 | PROPOSED |
| WEB-FR-023 | ADMIN shall view the audit history.                                                                                                                                                     | SYS-FR-015              | P0  | Read-only list with actor/action/target/outcome.                                                                                                                                                                                                                 | M08, M12 | Test         | WEB-P14 · API OP-AUD-001                       | <!--tc-->TC-040<!--/tc-->                 | PROPOSED |
| WEB-FR-024 | ADMIN shall create, edit, enable/disable and delete automation rules (temperature→fan, motion→lamp, schedule, security notification).                                                   | SYS-FR-019              | P1  | Validated form; `unlock` action not offered; rules marked "not approved/draft" until enabled.                                                                                                                                                                    | M09      | Test         | WEB-P11 · API OP-AUTO-001..004                 | <!--tc-->TC-042<!--/tc-->                 | PROPOSED |
| WEB-FR-025 | Automation UI shall show priority, conflicts, manual-override period and offline behaviour.                                                                                             | SYS-FR-019              | P1  | Conflicting rules flagged at save; last run and last result displayed.                                                                                                                                                                                           | M09      | Test         | WEB-P11                                        | <!--tc-->TC-042<!--/tc-->                 | PROPOSED |
| WEB-FR-026 | Notification center shall list security alerts, unknown-person events, disconnections, command failures, warnings with read/unread.                                                     | SYS-FR-013              | P0  | Unread badge count; mark read/all read; links to source.                                                                                                                                                                                                         | M10      | Test         | WEB-P12 · API OP-NTF-001/002                   | <!--tc-->TC-039<!--/tc-->                 | PROPOSED |
| WEB-FR-027 | Diagnostics shall show ESP32, Raspberry Pi, MQTT, Firebase, FaceService status, versions, last heartbeat, CPU temperature and memory if reported, and errors.                           | SYS-FR-008,021          | P0  | Missing metric = "Not available"; no fabricated value.                                                                                                                                                                                                           | M11      | Test         | WEB-P13 · DB system                            | <!--tc-->TC-021, TC-044<!--/tc-->         | PROPOSED |
| WEB-FR-028 | Logs page shall provide system events, command history and audit logs with filters and time range.                                                                                      | SYS-FR-022              | P0  | Role-limited tabs; pagination.                                                                                                                                                                                                                                   | M12      | Test         | WEB-P14 · API OP-LOG-001                       | <!--tc-->TC-040<!--/tc-->                 | PROPOSED |
| WEB-FR-029 | Settings shall provide language, theme, profile, system configuration (ADMIN) and version information.                                                                                  | Prompt M12              | P0  | Preferences persist per user; ADMIN-only settings validated server-side.                                                                                                                                                                                         | M12      | Test         | WEB-P15 · API OP-SET-001                       | <!--tc-->TC-045<!--/tc-->                 | PROPOSED |
| WEB-FR-030 | The Website shall switch between Mock and Firebase data providers; mock data shall be clearly labelled and excluded from production builds.                                             | SYS-CON-007             | P0  | Production build with mock provider fails; mock mode shows banner.                                                                                                                                                                                               | All      | Test         | ARCH §2, §14 · ADR-021                         | <!--tc-->TC-046<!--/tc-->                 | PROPOSED |
| WEB-FR-031 | Every page shall implement loading, empty, error, offline and permission-denied states.                                                                                                 | Prompt §8               | P0  | State matrix demonstrated per page.                                                                                                                                                                                                                              | All      | Test         | UI_DESIGN §9                                   | <!--tc-->TC-047<!--/tc-->                 | PROPOSED |
| WEB-FR-032 | Layout shall be responsive for desktop, tablet and mobile browsers with a collapsible sidebar.                                                                                          | Prompt §2, §8           | P0  | No horizontal scroll at 360 px; sidebar collapses; controls reachable.                                                                                                                                                                                           | All      | Test         | UI_DESIGN §10                                  | <!--tc-->TC-047<!--/tc-->                 | PROPOSED |
| WEB-FR-033 | All UI strings shall exist in vi and en with shared terminology keys.                                                                                                                   | Prompt §8               | P0  | Key parity test passes; no hard-coded user-visible text.                                                                                                                                                                                                         | All      | Test         | UI_DESIGN §11                                  | <!--tc-->TC-047<!--/tc-->                 | PROPOSED |

### 5.2 Website non-functional requirements

| ID          | Description                                                                                                                                             | Source      | Pri | Acceptance criteria                                                                               | Module | Verification       | Trace         | Related TC                | Approval |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --- | ------------------------------------------------------------------------------------------------- | ------ | ------------------ | ------------- | ------------------------- | -------- |
| WEB-NFR-001 | Accessibility target WCAG 2.1 AA for key flows (keyboard, focus, contrast, labels, live regions).                                                       | Prompt §8   | P0  | Automated axe run has no serious/critical violations on key pages; manual keyboard walk recorded. | All    | Test               | UI_DESIGN §12 | <!--tc-->TC-047<!--/tc--> | PROPOSED |
| WEB-NFR-002 | Performance budget (target, to be measured): initial JS ≤ 300 KB gzip, route code-splitting, Lighthouse performance ≥ 90 on overview (desktop profile). | Engineering | P1  | Measured values reported; failures logged as defects.                                             | All    | Test (measurement) | ARCH §4.1     | <!--tc-->TC-049<!--/tc--> | PROPOSED |
| WEB-NFR-003 | Domain logic (state machine, freshness, permissions, validators) shall be pure and unit tested.                                                         | Prompt §9   | P0  | Unit tests exist for each domain function; branch coverage reported (no fixed % claimed).         | All    | Test               | ARCH §2       | <!--tc-->TC-053<!--/tc--> | PROPOSED |
| WEB-NFR-004 | TypeScript strict, ESLint, Prettier; no `any` without comment; zod validation at every boundary.                                                        | AGENTS      | P0  | `tsc --noEmit`, `eslint` clean.                                                                   | All    | Test               | contracts     | <!--tc-->TC-053<!--/tc--> | PROPOSED |
| WEB-NFR-005 | Browser support (PROPOSED): last 2 stable versions of Chrome, Edge, Firefox, Safari.                                                                    | Engineering | P1  | Playwright smoke on Chromium, Firefox, WebKit.                                                    | All    | Test               | –             | <!--tc-->TC-047<!--/tc--> | PROPOSED |
| WEB-NFR-006 | No business logic in UI components; layers imported only downward.                                                                                      | Prompt §9   | P0  | Dependency-rule lint (eslint boundaries) passes.                                                  | All    | Test + Inspection  | ARCH §2       | <!--tc-->TC-053<!--/tc--> | PROPOSED |
| WEB-NFR-007 | Realtime listeners shall be scoped per page, detached on unmount; no listener on a root or whole-home node.                                             | DB §8       | P0  | Listener count per page recorded by test harness ≤ documented budget.                             | All    | Test               | DB §8         | <!--tc-->TC-049<!--/tc--> | PROPOSED |
| WEB-NFR-008 | Light and dark themes meet contrast 4.5:1 for text and 3:1 for UI components.                                                                           | UI_DESIGN   | P0  | Contrast checked by tool for every token pair.                                                    | All    | Test               | UI_DESIGN §2  | <!--tc-->TC-047<!--/tc--> | PROPOSED |

## 6. Page specifications

Common to all pages: backend dependency = `DataProvider`; states per §4 matrix; responsive rules per UI_DESIGN §10.

### WEB-P01 Login (M01)

- Purpose: authenticate. Roles: public.
- UI: email, password (show/hide), submit, "Forgot password" link, language/theme toggles, error alert.
- Data sources: Firebase Auth via provider; then `OP-AUTH-001` to resolve role/status.
- Interactions: submit; Enter key. Validation: email format (RFC-lite), password 8–128 chars; trimmed email; generic error "Email or password is incorrect"; throttled after repeated failures (SEC-011).
- States: loading (button spinner), error (generic), disabled-account message, offline banner.
- Responsive: single centred card at all widths.
- AC: WEB-FR-001, WEB-FR-002. Requirements: WEB-FR-001, WEB-FR-002.

### WEB-P02 Password recovery

- Roles: public. UI: email field, submit, neutral confirmation. Validation: email format. Backend: Firebase Auth reset email. Same response for unknown email. Requirement: WEB-FR-003.

### WEB-P03 Overview

- Roles: ADMIN, MEMBER, VIEWER (VIEWER: no controls, no security events).
- UI: KPI cards (system status, temperature, humidity, motion), device cards lamp/fan with quick control, door lock tile, connection tiles (ESP32, Pi, FaceService), recent security events list.
- Data: listeners on `sensors`, `devices`, `system`, last N `accessEvents`.
- Interactions: toggle lamp/fan; click tile → detail page.
- AC: all tiles show freshness; stale/unknown distinct from OFF. Requirements: WEB-FR-005, WEB-FR-006.

### WEB-P04 Device control list

- Roles: all view; ADMIN/MEMBER control. UI: device cards (requested vs reported, connection, last seen, sync badge), filter by status/type.
- Interactions: ON/OFF with confirmation-free single action; disabled while PENDING; retry on FAILED/TIMEOUT.
- Validation: server-validated; client prevents double submit and generates `clientRequestId`.
- Requirements: WEB-FR-006, WEB-FR-007, WEB-FR-008.

### WEB-P05 Device detail

- UI: state panel, command history table (status, issuer, issuedAt, ackedAt, error), pending command banner. Requirements: WEB-FR-007, WEB-FR-008, WEB-FR-009.

### WEB-P06 Environmental monitoring

- Roles: all. UI: live value cards (°C, %RH, PIR), sensor status, line charts with range selector, motion event list, stale/invalid badges.
- Data: `sensors`, `telemetryHistory` (raw ≤24 h, hourly beyond). Requirements: WEB-FR-010, WEB-FR-011, WEB-FR-012.

### WEB-P07 Security center

- Roles: ADMIN, MEMBER (VIEWER denied). UI: door status (lock + position + source/age), recognition service status, recent accepted/rejected events, motion events, warnings list.
- No unlock control. Requirements: WEB-FR-013.

### WEB-P08 Face recognition management

- Roles: ADMIN full; MEMBER read-only list (names/status); VIEWER denied.
- UI: capacity bar, persons table (search, status filter), "Add person" wizard (name 1–60 chars, optional linked member, consent confirmation checkbox, then progress stepper), row actions (activate/deactivate, delete), service panel (state, model version, last latency from live events), statistics derived from events.
- Validation: name charset limited (letters, digits, space, `-_'.`), no control characters; consent checkbox required.
- States include FaceService unavailable → actions disabled with reason.
- Requirements: WEB-FR-014 … WEB-FR-018.

### WEB-P09 Access history

- Roles: ADMIN full; MEMBER without scores; VIEWER denied.
- UI: table columns Event ID, Time, User, Recognition, Authorization, Actuator, Door state; filters; pagination; export (ADMIN, P1). Requirements: WEB-FR-019, WEB-FR-020, WEB-FR-021.

### WEB-P10 User management

- Roles: ADMIN. UI: members table (name, email, role, status, last login), invite dialog (email, role), role select, activate/deactivate, protections for last ADMIN. Validation: email format, role enum. Requirements: WEB-FR-022.

### WEB-P11 Automation (P1)

- Roles: ADMIN edit; MEMBER view. UI: rule list (enabled, priority, last run/result), editor (trigger, conditions, actions, cooldown, override), conflict panel. Validation: thresholds within sensor range, cooldown ≥ 60 s, action device must exist, `unlock` not selectable. Requirements: WEB-FR-024, WEB-FR-025.

### WEB-P12 Notifications

- Roles: all authenticated (content filtered by role). UI: list with severity icon, read/unread, filters, mark all read. Requirements: WEB-FR-026.

### WEB-P13 Diagnostics

- Roles: ADMIN (MEMBER read-only summary). UI: component status table, heartbeat ages, versions, optional Pi temperature/memory, error list. Requirements: WEB-FR-027.

### WEB-P14 Logs

- Roles: ADMIN full; MEMBER commands tab only. Tabs: system events, command history, audit logs; filters (level, source, time); JSON detail drawer (scrubbed). Requirements: WEB-FR-023, WEB-FR-028.

### WEB-P15 Settings

- Roles: all (profile, language, theme); ADMIN (home name, timezone, stale/timeouts within bounds, retention view). About: version, build, data provider. Requirements: WEB-FR-029, WEB-FR-033.
