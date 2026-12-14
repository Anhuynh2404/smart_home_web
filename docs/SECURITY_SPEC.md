# SECURITY SPEC

Status: DRAFT V0.1.1-dev, **PENDING USER APPROVAL**. All requirement approval statuses are PROPOSED.

## 1. Principles

1. **Backend authority:** authorization is enforced by Cloud Functions and Realtime Database Rules. UI hiding is cosmetic only.
2. **Deny by default:** root rules `false`; each path opened explicitly; unknown keys rejected.
3. **Biometric minimisation:** face images and embeddings never leave the Raspberry Pi (SYS-NFR-004).
4. **Fail closed** for access decisions; **fail safe for egress** (a person must always be able to leave).
5. **No secrets in the frontend or repository.**
6. **Least privilege** for users, gateway and functions.
7. **No remote unlock** in the MVP.

## 2. Threat model (STRIDE-based, risk-oriented)

| ID   | Threat                                                   | Asset              | Mitigation (requirement)                                                                | Likelihood/Impact (PROPOSED) |
| ---- | -------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------- | ---------------------------- |
| T-01 | Client writes `commands`, `desiredState`, roles directly | Device control     | Rules deny; Functions only (SEC-001, SEC-002)                                           | M/H                          |
| T-02 | Privilege escalation by editing own role                 | RBAC               | Role in custom claims + `members`, not client-writable (SEC-004)                        | M/H                          |
| T-03 | Cross-home data access                                   | Data isolation     | `homeId` claim check in every rule (SEC-002)                                            | L/H                          |
| T-04 | Replay/duplicate of command                              | Actuation          | unique commandId, TTL, device dedupe (SEC-010)                                          | M/M                          |
| T-05 | Brute-force login                                        | Accounts           | Auth throttling, App Check, UI lockout messaging (SEC-011)                              | H/M                          |
| T-06 | Stolen/disabled user token                               | Sessions           | Token revocation + per-call member re-check (SEC-004, SEC-017)                          | M/H                          |
| T-07 | XSS via names/event text                                 | Browser            | React escaping, validation, CSP (SEC-012)                                               | M/M                          |
| T-08 | Rogue MQTT client/spoofed ESP32                          | Telemetry/commands | Broker auth + ACL + per-device credentials; gateway validates schema (SEC-008, SEC-009) | M/H                          |
| T-09 | Exposed broker                                           | LAN → Internet     | LAN-only listener, no port-forward, external scan (SEC-008)                             | M/H                          |
| T-10 | Gateway credential theft                                 | Home data          | Custom token with narrow rules, rotation, revocation (SEC-009)                          | M/H                          |
| T-11 | Biometric leakage in cloud/logs                          | Privacy            | key denylist in schemas/rules/gateway filter, scans (SEC-006)                           | L/H                          |
| T-12 | Face spoofing by printed photo / phone screen            | Physical access    | Known unmitigated limitation; real-door deployment RESTRICTED (SEC-015)                 | H/H                          |
| T-13 | Unauthorized enrollment of an attacker's face            | Physical access    | ADMIN-only, physical presence, consent, audit (SEC-016)                                 | M/H                          |
| T-14 | Recognition mistaken for physical door state             | Safety/trust       | Separate recognition/authorization/actuator/door facts (SYS-FR-009)                     | M/H                          |
| T-15 | FaceService crash opens door                             | Physical access    | Fail-closed (SEC-014)                                                                   | L/H                          |
| T-16 | Person trapped by failed lock                            | Life safety        | Mechanical egress independent of cloud/face (SEC-021)                                   | L/Critical                   |
| T-17 | PII in notifications/logs                                | Privacy            | Minimisation (SEC-018)                                                                  | M/M                          |
| T-18 | Dependency/supply-chain compromise                       | Build              | lockfile, audit, secret scan in CI (SEC-005)                                            | M/M                          |
| T-19 | Dev data/credentials leaking into prod                   | Environments       | Separate projects (SEC-020)                                                             | L/H                          |
| T-20 | Audit tampering                                          | Accountability     | append-only, Functions-written (SEC-013)                                                | L/M                          |
| T-21 | Pi under-voltage corrupts local DB                       | Availability       | PSU requirement, backups of non-biometric metadata (ISSUE-03)                           | M/M                          |

## 3. Authentication

Firebase Authentication email/password. Accounts are created only by invitation (ADMIN) – public self-registration is disabled (PROPOSED). Password policy: ≥ 8 chars enforced by Firebase policy + client hint (PROPOSED: 12). Password reset via email with neutral response. MFA: P2. App Check (reCAPTCHA Enterprise/v3 on web) enforced on Functions and RTDB in production; debug tokens only for dev/emulator.

## 4. Role-based access control

Roles: **ADMIN**, **MEMBER**, **VIEWER**. A user belongs to one home (`homeId`, `role` custom claims) and has a `members/{uid}` record (`status ACTIVE|DISABLED`). Every privileged Function re-reads the member record.

Legend: R read, C control/create, U update, D delete, – none, (own) own records only.

| Capability                                                | ADMIN                         | MEMBER                | VIEWER          |
| --------------------------------------------------------- | ----------------------------- | --------------------- | --------------- |
| View overview, sensors, devices, telemetry                | R                             | R                     | R               |
| Lamp/fan commands                                         | C                             | C                     | –               |
| View command history (own / all)                          | all                           | own                   | –               |
| View security center & door state                         | R                             | R                     | –               |
| View access history                                       | R (incl. score/margin)        | R (no score/margin)   | –               |
| Export access history                                     | C (P1)                        | –                     | –               |
| View face user list                                       | R                             | R (name, status only) | –               |
| Request enroll / activate / deactivate / delete face user | C                             | –                     | –               |
| View notifications                                        | R (all types)                 | R (security + device) | R (system only) |
| Mark own notifications read                               | U                             | U                     | U               |
| View diagnostics                                          | R                             | R (summary)           | –               |
| View system events                                        | R                             | –                     | –               |
| View audit logs                                           | R                             | –                     | –               |
| Manage automation                                         | C/U/D                         | R                     | –               |
| Manage members (invite, role, status)                     | C/U                           | –                     | –               |
| Home settings                                             | U                             | –                     | –               |
| Own profile/preferences                                   | U                             | U                     | U               |
| Gateway provisioning                                      | C                             | –                     | –               |
| Remote door unlock                                        | **not available to any role** | –                     | –               |

Rules: last ADMIN cannot be demoted/disabled; role changes revoke the user's refresh tokens; self-demotion allowed only if another ADMIN exists.

## 5. Firebase Security Rules, Functions and App Check

- Layout and validation in [DATABASE_SCHEMA](DATABASE_SCHEMA.md); operations in [API_CONTRACT](API_CONTRACT.md).
- Direct client writes are limited to: own `users/{uid}` preferences (`displayName`, `locale`, `theme`) and `notifications/{homeId}/{uid}/{id}/read`.
- Gateway principal (custom claims `gatewayId`, `homeId`) may write only: `devices/*/reportedState`, `devices/*/connection`, `sensors/*/reading`, `telemetryHistory/*`, `commands/*` status fields (transitions validated), `accessEvents` (create only), `faceUsers/*` status fields and `faceRequests/*` status fields, `system/*`, `systemEvents`. It cannot read `members`, `auditLogs`, `users`.
- Every schema has `$other: validate false`; the denylist keys `image`, `photo`, `embedding`, `vector`, `template`, `faceData` are rejected anywhere.
- Rules are tested in the Emulator Suite (Phase 1/3).

## 6. Biometric privacy and facial enrollment security

1. FaceService runs only on the Pi; embeddings stored in the Pi's encrypted SQLite (AES-GCM per face-edge SPEC); enrollment images deleted immediately (face-edge SPEC).
2. Cloud holds only metadata: `faceUserId` (pseudonym), display name, status, sample count, model version, consent timestamp.
3. No image/embedding/vector/template in Firebase, MQTT, FCM, logs, notification text, exports, screenshots or test fixtures.
4. Gateway has an outbound **denylist filter** and a size cap on every cloud write; violation → drop + SECURITY system event.
5. Enrollment: only ADMIN; request is time-limited (`expiresAt` 5 min); physical presence at the door camera; consent recorded (`consentRecordedAt/By`); Pi confirms; audit entry; notification to all ADMINs.
6. Deletion: Pi deletes vectors and row, verifies, then confirms; the cloud record is removed only then; access events keep the pseudonymous `faceUserId` and display "Deleted person".
7. Display name may be a nickname (UI hint). The Website must never request camera access for faces.

## 7. Credential and secret management

| Secret                                                                                                         | Location                                                         | Never in           |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------ |
| Firebase web config + App Check site key                                                                       | frontend env (public identifiers)                                | –                  |
| Service-account keys                                                                                           | none required in repo; Functions use runtime default credentials | repo, frontend, Pi |
| Gateway refresh secret                                                                                         | Pi file mode 0600, dedicated user                                | repo, logs, cloud  |
| Mosquitto passwords                                                                                            | Pi password file; ESP32 NVS                                      | repo               |
| Face DB encryption key                                                                                         | Pi env/key file 0600 (face-edge SPEC)                            | repo, cloud        |
| Controls: `.gitignore` for `.env*`, `serviceAccount*.json`, `*.pem`, `*.key`; secret scan on repo and `dist/`. |

## 8. MQTT security and network isolation

Mosquitto: `allow_anonymous false`; per-client credentials; ACL per topic ([MQTT_PROTOCOL](MQTT_PROTOCOL.md) §10); gateway-only loopback listener for internal topics; LAN listener for ESP32; TLS preferred (ESP32 capability and certificate provisioning TBD); no port-forwarding/UPnP; IoT devices on a separate SSID/VLAN where possible (PROPOSED). Pi → Firebase connections outbound only.

## 9. Session management

Firebase ID tokens (≤ 1 h) with refresh; sign-out clears persistence and detaches listeners; inactivity timeout 30 min for ADMIN sessions (PROPOSED); disabled accounts: Function calls `revokeRefreshTokens`, rules deny writes immediately via member status check, UI forced to login on next token refresh or immediately via listener on own `members/{uid}`.

## 10. Specific attack controls

- **Replay:** commandId (ULID) + `issuedAt/expiresAt`; gateway keeps processed IDs; devices keep ring buffer; MQTT messages carry `schemaVersion`, `seq`; expired = dropped.
- **Brute force:** Firebase Auth rate limits, App Check, generic errors, per-IP/per-account throttling within Functions for callable login-adjacent operations; face recognition cooldown from FaceService (consecutive rejects) is surfaced as a security event.
- **Device spoofing:** per-node MQTT credentials, ACL `node/{nodeId}/#` only, gateway checks `nodeId` against registry, schema + range validation.
- **Command injection:** only enumerated actions/params are accepted (`SET_POWER`, `ON|OFF`); no free-text reaches MQTT or shell; server-side schema validation; parameterised everything.
- **XSS/injection:** React default escaping, no `dangerouslySetInnerHTML`, CSP (`default-src 'self'`; Firebase endpoints allow-listed), input length/charset validation.

## 11. Audit logging and data retention

Audit entries are written only by Functions (append-only; no client write/delete). Audited actions: API_CONTRACT §9. Retention per SYS-NFR-009; user/data deletion on request by ADMIN (face data via Pi-confirmed flow).

## 12. Recovery, emergency operation and physical door safety

- Emergency egress must work **mechanically** (thumb-turn/push-bar/manual key – hardware TBD) and **never depend on** Internet, Firebase, MQTT, FaceService or power (SEC-021).
- Fail-secure vs fail-safe lock behaviour must be decided with the hardware (ADR-005) and a fire/safety review; the Website must not describe any state it cannot observe.
- On gateway/FaceService failure the door stays in its default locked state for entry (fail-closed for access) while egress remains mechanical.
- Backup/recovery: Firebase config and rules in git; Pi configuration backed up without secrets or biometric data; embeddings recoverable only by re-enrollment unless user approves a local encrypted backup (not in MVP).
- Presentation attack gate: **real-door deployment is RESTRICTED** until an anti-spoofing evaluation (printed photo, phone screen) has been executed and its results documented (SEC-015); lab/demo use may proceed with a visible disclaimer.

## 13. Security requirements

| ID      | Description                                                                                                                                  | Source               | Pri | Acceptance criteria                                                                                          | Module        | Verification                 | Trace                   | Related TC                        | Approval |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | --- | ------------------------------------------------------------------------------------------------------------ | ------------- | ---------------------------- | ----------------------- | --------------------------------- | -------- |
| SEC-001 | All state-changing operations shall be authorized by the backend (Functions/Rules) irrespective of the UI.                                   | Prompt §9; AGENTS    | P0  | Direct DB write/API call with insufficient role is rejected; UI-disabled control bypass attempt fails.       | All           | Test                         | ARCH §9 · Rules, API §2 | <!--tc-->TC-001, TC-005<!--/tc--> | PROPOSED |
| SEC-002 | RTDB rules shall be deny-by-default with explicit per-path grants and `homeId` isolation.                                                    | Prompt §9            | P0  | Root deny; cross-home read/write denied; unknown keys rejected.                                              | All           | Test                         | DB §6                   | <!--tc-->TC-006<!--/tc-->         | PROPOSED |
| SEC-003 | App Check shall be enforced for production Functions and RTDB.                                                                               | Prompt §5            | P0  | Request without valid App Check token is rejected (prod config; emulator verification of enforcement flag).  | All           | Test                         | ARCH §9                 | <!--tc-->TC-007<!--/tc-->         | PROPOSED |
| SEC-004 | Roles shall be held in server-set custom claims plus member record; role/status changes shall take effect via re-check and token revocation. | SYS-FR-014           | P0  | After role change/disable, privileged calls fail immediately.                                                | M08           | Test                         | API OP-USER-003/004     | <!--tc-->TC-004, TC-041<!--/tc--> | PROPOSED |
| SEC-005 | No credentials or secrets in repo/frontend/build output; secret scanning in CI.                                                              | SYS-NFR-005          | P0  | Scan finds none.                                                                                             | All           | Test                         | §7                      | <!--tc-->TC-036<!--/tc-->         | PROPOSED |
| SEC-006 | Biometric exclusion: image/photo/embedding/vector/template/faceData keys are rejected by schemas, rules and gateway filter.                  | SYS-NFR-004          | P0  | Fixtures containing such keys are rejected at each boundary; scans find none in logs.                        | M06           | Test                         | §6                      | <!--tc-->TC-031<!--/tc-->         | PROPOSED |
| SEC-007 | No remote door unlock capability exists in API, UI, automation or MQTT mapping.                                                              | SYS-FR-017           | P0  | Operation list and schemas contain no unlock action; attempts rejected.                                      | M05           | Test + Inspection            | API §4                  | <!--tc-->TC-032<!--/tc-->         | PROPOSED |
| SEC-008 | Mosquitto shall require authentication, enforce ACLs, and not be reachable from the Internet.                                                | SYS-NFR-006          | P0  | Anonymous connection refused; cross-topic publish denied; external scan closed.                              | Gateway       | Test                         | MQTT §10                | <!--tc-->TC-037<!--/tc-->         | PROPOSED |
| SEC-009 | The gateway shall authenticate to Firebase with a least-privilege, revocable custom-token identity (no Admin SDK key on the Pi).             | ADR-010              | P0  | Gateway cannot read members/audit or write outside its allowed paths; revocation stops writes.               | Gateway       | Test                         | DB §6                   | <!--tc-->TC-038<!--/tc-->         | PROPOSED |
| SEC-010 | Replay and duplicate commands shall be rejected using commandId, expiry and sequence checks.                                                 | SYS-FR-007           | P0  | Re-sent old commandId and expired command cause no actuation.                                                | M03           | Test                         | MQTT §8                 | <!--tc-->TC-016, TC-017<!--/tc--> | PROPOSED |
| SEC-011 | Brute-force login attempts shall be throttled and not reveal account existence.                                                              | Prompt §7 M01        | P0  | After N failures (PROPOSED 5) attempts are throttled; messages identical.                                    | M01           | Test                         | §3, §10                 | <!--tc-->TC-002<!--/tc-->         | PROPOSED |
| SEC-012 | User-supplied text shall be validated server-side and rendered escaped; CSP shall be set on Hosting.                                         | Engineering          | P0  | Script payloads in names/notes render inert; CSP header present.                                             | All           | Test                         | §10                     | <!--tc-->TC-048<!--/tc-->         | PROPOSED |
| SEC-013 | Audit log shall be append-only and written only by Functions.                                                                                | SYS-FR-015           | P0  | Client write/delete to auditLogs denied; entries created for audited actions.                                | M08, M12      | Test                         | DB auditLogs            | <!--tc-->TC-040<!--/tc-->         | PROPOSED |
| SEC-014 | Access control shall fail closed: if FaceService/Access Controller is unavailable no entry is granted by recognition.                        | SYS-FR-016           | P0  | With FaceService stopped, no actuator command is issued; diagnostics show the fault.                         | Gateway       | Test                         | ARCH §7                 | <!--tc-->TC-033<!--/tc-->         | PROPOSED |
| SEC-015 | Real-door deployment is RESTRICTED until presentation-attack tests (printed photo, phone screen) are executed and results documented.        | face-edge limitation | P0  | Test report with sample sizes exists, or deployment flagged RESTRICTED in UI/docs.                           | M06           | Test (hardware)              | ADR-013                 | <!--tc-->TC-034<!--/tc-->         | PROPOSED |
| SEC-016 | Face enrollment requires ADMIN authorization, physical presence, consent record and Pi confirmation; all audited.                            | ADR-012              | P0  | MEMBER/VIEWER requests rejected; consent timestamp stored; audit entry exists.                               | M06           | Test                         | API OP-FACE-002         | <!--tc-->TC-028<!--/tc-->         | PROPOSED |
| SEC-017 | Sessions shall expire/refresh safely and be terminated on logout or account disable.                                                         | WEB-FR-002           | P0  | Post-logout/disable token use is rejected.                                                                   | M01           | Test                         | §9                      | <!--tc-->TC-004<!--/tc-->         | PROPOSED |
| SEC-018 | Notifications, exports and logs shall minimise PII and exclude biometric data.                                                               | Privacy              | P0  | Notification payloads contain only keys, ids and display name.                                               | M10           | Test                         | DB notifications        | <!--tc-->TC-039<!--/tc-->         | PROPOSED |
| SEC-019 | Data shall be pruned per the retention policy and deletable on request.                                                                      | SYS-NFR-009          | P1  | Pruning job and deletion flow verified.                                                                      | M12           | Test                         | DB §3                   | <!--tc-->TC-051<!--/tc-->         | PROPOSED |
| SEC-020 | Development and production shall use separate Firebase projects and credentials.                                                             | ADR-019              | P1  | Config inspection shows distinct project IDs; dev credentials cannot access prod.                            | All           | Inspection + Test            | ARCH §3                 | <!--tc-->TC-054<!--/tc-->         | PROPOSED |
| SEC-021 | Emergency egress shall not depend on cloud connectivity, MQTT, FaceService, or software state.                                               | Prompt (door safety) | P0  | Hardware design review plus test: with all services stopped the door can be opened from inside mechanically. | Door hardware | Inspection + Test (hardware) | §12                     | <!--tc-->TC-035<!--/tc-->         | PROPOSED |
