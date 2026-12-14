# API CONTRACT

Status: DRAFT V0.1.1-dev, PENDING USER APPROVAL. Covers Website → Backend and Gateway → Backend. Android (DEFERRED) will reuse the same operations. Data shapes: [DATABASE_SCHEMA](DATABASE_SCHEMA.md); device protocol: [MQTT_PROTOCOL](MQTT_PROTOCOL.md).

## 1. Transport and conventions

- **Reads** use Realtime Database listeners/queries under rules (operations marked `RTDB-READ`). **Mutations** use Firebase callable Cloud Functions (`CALLABLE`). Gateway writes use rule-scoped RTDB writes (`GW-WRITE`, §8) plus two HTTPS functions for provisioning.
- Authentication: Firebase ID token (all operations except `OP-AUTH-003`, `OP-GW-001`). Production also requires an App Check token.
- Envelope for callables: request `{ "clientRequestId": "<uuid v4>", ...fields }`; success `{ "ok": true, "data": {...} }`; failure is an HttpsError whose `details` is `{ "errorCode": "<CODE>", "messageKey": "<i18n key>" }`. User-visible text comes from i18n keys, never from the backend.
- Every callable validates its payload against the JSON Schema in `contracts/` (`additionalProperties: false`). Unknown fields → `INVALID_ARGUMENT`.
- Every callable: (1) verify token, (2) re-read `members/{uid}` (status, role), (3) validate, (4) authorize, (5) execute transactionally where needed, (6) write audit entry (§9).
- Time: all timestamps epoch ms UTC.

## 2. Authorization summary

Roles per SECURITY_SPEC §4. In the table below "A/M/V" = ADMIN/MEMBER/VIEWER. Authorization is evaluated in Functions and mirrored by Rules.

## 3. Operations

| Operation ID | Name                     | Kind                             | Auth           | Roles                         | Idempotent            | Audit | Summary                                                                                                                         |
| ------------ | ------------------------ | -------------------------------- | -------------- | ----------------------------- | --------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------- |
| OP-AUTH-001  | GetMySession             | CALLABLE                         | token          | A M V                         | yes                   | no    | Returns `{ uid, role, status, homeId, locale, theme }`; refuses DISABLED members (`MEMBER_DISABLED`); refreshes claims if stale |
| OP-AUTH-002  | RevokeMySessions         | CALLABLE                         | token          | A M V                         | yes                   | yes   | Sign out everywhere                                                                                                             |
| OP-AUTH-003  | RequestPasswordReset     | Firebase Auth SDK                | none           | public                        | yes                   | no    | Neutral response                                                                                                                |
| OP-DEV-001   | GetDevices               | RTDB-READ                        | token          | A M V (door: A M)             | –                     | no    | `/homes/{h}/devices`                                                                                                            |
| OP-DEV-002   | GetDevice                | RTDB-READ                        | token          | A M V                         | –                     | no    | single device                                                                                                                   |
| OP-SEN-001   | GetSensors               | RTDB-READ                        | token          | A M V                         | –                     | no    | `/sensors`                                                                                                                      |
| OP-SEN-002   | GetTelemetryHistory      | RTDB-READ                        | token          | A M V                         | –                     | no    | `telemetryHistory` query by sensor + bucket range (≤ 31 days per request)                                                       |
| OP-CMD-001   | SendDeviceCommand        | CALLABLE                         | token          | A M                           | yes (clientRequestId) | yes   | §4.1                                                                                                                            |
| OP-CMD-002   | GetCommandStatus         | RTDB-READ                        | token          | A (all), M (own)              | –                     | no    | `/commands/{commandId}`                                                                                                         |
| OP-CMD-003   | ListCommands             | RTDB-READ                        | token          | A (all), M (own)              | –                     | no    | by `deviceId`, paginated by `issuedAt`                                                                                          |
| OP-ACC-001   | ListAccessEvents         | RTDB-READ                        | token          | A (full), M (no score/margin) | –                     | no    | paginated by `ts`                                                                                                               |
| OP-ACC-002   | ExportAccessEvents (P1)  | CALLABLE                         | token          | A                             | no                    | yes   | returns CSV download token; no biometric fields                                                                                 |
| OP-FACE-001  | ListFaceUsers            | RTDB-READ                        | token          | A (full), M (name/status)     | –                     | no    | `/faceUsers`                                                                                                                    |
| OP-FACE-002  | RequestFaceEnrollment    | CALLABLE                         | token          | A                             | yes                   | yes   | §4.2                                                                                                                            |
| OP-FACE-003  | RequestFaceActivation    | CALLABLE                         | token          | A                             | yes                   | yes   | activate/deactivate                                                                                                             |
| OP-FACE-004  | RequestFaceDeletion      | CALLABLE                         | token          | A                             | yes                   | yes   | deletion request                                                                                                                |
| OP-FACE-005  | CancelFaceRequest        | CALLABLE                         | token          | A                             | yes                   | yes   | only QUEUED/AWAITING_SUBJECT                                                                                                    |
| OP-FACE-006  | GetFaceRequest           | RTDB-READ                        | token          | A                             | –                     | no    | `/faceRequests/{id}`                                                                                                            |
| OP-NTF-001   | ListNotifications        | RTDB-READ                        | token          | A M V                         | –                     | no    | own path                                                                                                                        |
| OP-NTF-002   | MarkNotificationRead     | RTDB-WRITE (own `read`,`readAt`) | token          | A M V                         | yes                   | no    | rule-limited to those two fields                                                                                                |
| OP-AUTO-001  | ListAutomations          | RTDB-READ                        | token          | A M                           | –                     | no    |                                                                                                                                 |
| OP-AUTO-002  | UpsertAutomation         | CALLABLE                         | token          | A                             | yes                   | yes   | validated; `unlock` impossible                                                                                                  |
| OP-AUTO-003  | SetAutomationEnabled     | CALLABLE                         | token          | A                             | yes                   | yes   |                                                                                                                                 |
| OP-AUTO-004  | DeleteAutomation         | CALLABLE                         | token          | A                             | yes                   | yes   |                                                                                                                                 |
| OP-DIAG-001  | GetDiagnostics           | RTDB-READ                        | token          | A (full), M (summary)         | –                     | no    | `/system/*`                                                                                                                     |
| OP-USER-001  | ListMembers              | RTDB-READ                        | token          | A                             | –                     | no    |                                                                                                                                 |
| OP-USER-002  | InviteMember             | CALLABLE                         | token          | A                             | yes                   | yes   | email + role                                                                                                                    |
| OP-USER-003  | SetMemberRole            | CALLABLE                         | token          | A                             | yes                   | yes   | last-ADMIN protected; revokes tokens                                                                                            |
| OP-USER-004  | SetMemberStatus          | CALLABLE                         | token          | A                             | yes                   | yes   | disable → revoke tokens                                                                                                         |
| OP-AUD-001   | ListAuditLogs            | RTDB-READ                        | token          | A                             | –                     | no    |                                                                                                                                 |
| OP-LOG-001   | ListSystemEvents         | RTDB-READ                        | token          | A                             | –                     | no    |                                                                                                                                 |
| OP-SET-001   | UpdateHomeSettings       | CALLABLE                         | token          | A                             | yes                   | yes   | bounds per DB §2.2                                                                                                              |
| OP-GW-001    | ExchangeProvisioningCode | HTTPS                            | code           | gateway                       | yes                   | yes   | returns custom token + refresh secret                                                                                           |
| OP-GW-002    | RefreshGatewayToken      | HTTPS                            | refresh secret | gateway                       | yes                   | yes   | rotates credentials                                                                                                             |
| OP-GW-003    | CreateProvisioningCode   | CALLABLE                         | token          | A                             | no                    | yes   | one-time, 15-min code                                                                                                           |

## 4. Key request/response schemas

### 4.1 OP-CMD-001 SendDeviceCommand

Request:

```json
{
  "clientRequestId": "6f1c2b1e-4c1c-4e0f-9a7b-3f0e8f2d1a11",
  "deviceId": "lamp-01",
  "action": "SET_POWER",
  "params": { "power": "ON" },
  "ttlMs": 15000
}
```

Validation: `deviceId` exists, `type ∈ {LAMP, FAN}`, `controllable=true`; `action` enum only `SET_POWER`; `params.power ∈ {ON, OFF}`; `ttlMs` 3000–60000 (default `homes.settings.commandTtlMs`). Any other action (including anything resembling unlock/open) → `ACTION_FORBIDDEN_MVP` (door) or `ACTION_NOT_SUPPORTED`.
Response (the command was **accepted for processing**, not executed):

```json
{
  "ok": true,
  "data": {
    "commandId": "01JABCDEFGHJKMNPQRSTVWXYZ0",
    "status": "PENDING",
    "expiresAt": 1765600000000,
    "ackDeadline": 1765599995000,
    "desiredVersion": 42
  }
}
```

**A successful response means only that the command is stored as PENDING. It never means the device executed it.**
Preconditions checked: gateway ONLINE and node ONLINE (else `GATEWAY_OFFLINE`/`DEVICE_OFFLINE`), rate limit (30/min/user), no duplicate `clientRequestId` (returns the original result).

### 4.2 OP-FACE-002 RequestFaceEnrollment

Request:

```json
{
  "clientRequestId": "0d7c3a60-6a52-4a62-8c9e-111111111111",
  "displayName": "Nguyen An",
  "linkedUid": "u_9aXk2",
  "consentConfirmed": true
}
```

Rules: `consentConfirmed` must be `true`; `displayName` 1–60 chars; no image/template fields exist in the schema; capacity check (`FACE_CAPACITY`, default cap 10 active users, configurable ≤ limit stated by face-edge SPEC "5–10"); only one in-flight face request (`FACE_REQUEST_ACTIVE`).
Response:

```json
{
  "ok": true,
  "data": {
    "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
    "requestId": "01JABCDEFGHJKMNPQRSTVWXY11",
    "status": "QUEUED",
    "expiresAt": 1765589300000
  }
}
```

Completion is reported **only** by the gateway through `faceRequests/{id}.status` and `faceUsers/{id}.status` (§8).

### 4.3 OP-FACE-003 RequestFaceActivation

```json
{
  "clientRequestId": "0d7c3a60-6a52-4a62-8c9e-222222222222",
  "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
  "active": false
}
```

Response `{ "ok": true, "data": { "requestId": "<ULID>", "status": "QUEUED" } }`. Allowed when current status is ACTIVE or INACTIVE.

### 4.4 OP-FACE-004 RequestFaceDeletion

```json
{
  "clientRequestId": "0d7c3a60-6a52-4a62-8c9e-333333333333",
  "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
  "confirmName": "Nguyen An"
}
```

`confirmName` must equal the stored `displayName`. Sets `faceUsers.status=PENDING_DELETION`; the record is removed only after the gateway confirms deletion verified on the Pi.

### 4.5 OP-USER-003 SetMemberRole

```json
{ "clientRequestId": "0d7c3a60-6a52-4a62-8c9e-444444444444", "uid": "u_7bQ1z", "role": "MEMBER" }
```

Errors: `LAST_ADMIN`, `FORBIDDEN`, `NOT_FOUND`.

### 4.6 Representative read response (OP-CMD-002)

```json
{
  "commandId": "01JABCDEFGHJKMNPQRSTVWXYZ0",
  "deviceId": "lamp-01",
  "status": "SUCCESS",
  "issuedAt": 1765599985000,
  "sentAt": 1765599985400,
  "ackedAt": 1765599985900,
  "resultState": { "power": "ON" }
}
```

## 5. Command lifecycle

States: **PENDING, SENT, SUCCESS, FAILED, TIMEOUT, EXPIRED** (no others).

| State   | Meaning                                                                                                      | Written by         |
| ------- | ------------------------------------------------------------------------------------------------------------ | ------------------ |
| PENDING | Stored by Functions, not yet handed to MQTT                                                                  | FN                 |
| SENT    | Gateway published `cmd` to the node broker topic (QoS 1). **Not an acknowledgement.**                        | GW                 |
| SUCCESS | Node sent a valid `ack` with `result=OK` and the reported state matches the request; `reportedState` updated | GW                 |
| FAILED  | Node rejected/failed (`errorCode`), target offline at send time, superseded or cancelled                     | GW / FN            |
| TIMEOUT | Command was SENT but no valid ack arrived before `ackDeadline`. Physical outcome is **unknown**              | GW (or FN sweeper) |
| EXPIRED | `expiresAt` passed while PENDING/SENT without being executed; never sent afterwards                          | GW/FN sweeper      |

Valid transitions (all others rejected by Rules and Functions):

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> SENT: gateway publishes
  PENDING --> FAILED: offline / superseded / cancelled
  PENDING --> EXPIRED: expiresAt reached
  SENT --> SUCCESS: valid ack OK
  SENT --> FAILED: ack rejected or failed
  SENT --> TIMEOUT: ackDeadline reached
  SENT --> EXPIRED: expiresAt reached before ack deadline processing
  SUCCESS --> [*]
  FAILED --> [*]
  TIMEOUT --> [*]
  EXPIRED --> [*]
```

Terminal states are immutable.

- **Transport ack vs execution ack:** MQTT QoS 1 `PUBACK` confirms only broker receipt (`PENDING → SENT`); it is **never** a command execution acknowledgement. Only a valid application-level `node/{id}/ack` transitions `SENT → SUCCESS` or `SENT → FAILED`.
- **Late ack & reconciliation after TIMEOUT:** If the physical node executed a command but its `ack` arrived after `ackDeadline` (`TIMEOUT`), the command status remains `TIMEOUT` (immutable). However, the gateway updates `devices/{id}/reportedState` from the late `ack` (or subsequent retained `state` snapshot) and logs `systemEvents` (`LATE_ACK` / `STATE_RECONCILED_AFTER_TIMEOUT`). The Website displays the historical command as `TIMEOUT` while reconciling the device's current `reportedState` to truth.
- **Out-of-order acks:** If an `ack` arrives with `desiredVersion < reportedState.ackVersion`, the gateway logs `OUT_OF_ORDER_ACK` and does **not** overwrite `reportedState` with stale state.

**Meaning of acknowledgement:** an `ack` is the controller's statement that it processed `commandId` and drove its GPIO/MOSFET output (`feedbackMode=OPEN_LOOP` for confirmed lamp/fan hardware). Unless physical load feedback hardware (`feedbackMode=LOAD_SENSE`) is installed, `SUCCESS` proves controller-level output actuation, **not** verified electrical load operation (e.g. a burned-out bulb or disconnected 12V supply).

## 6. Error codes

| errorCode                | HttpsError code     | Meaning                                                             |
| ------------------------ | ------------------- | ------------------------------------------------------------------- |
| UNAUTHENTICATED          | unauthenticated     | Missing/invalid token                                               |
| APP_CHECK_FAILED         | failed-precondition | Missing/invalid App Check token                                     |
| FORBIDDEN                | permission-denied   | Role lacks permission                                               |
| MEMBER_DISABLED          | permission-denied   | Account disabled                                                    |
| INVALID_ARGUMENT         | invalid-argument    | Schema/validation failure                                           |
| NOT_FOUND                | not-found           | Entity missing                                                      |
| DEVICE_OFFLINE           | failed-precondition | Node OFFLINE/UNKNOWN                                                |
| GATEWAY_OFFLINE          | failed-precondition | Gateway OFFLINE                                                     |
| ACTION_NOT_SUPPORTED     | invalid-argument    | Action not in device capabilities                                   |
| ACTION_FORBIDDEN_MVP     | permission-denied   | Door/unlock or other excluded action                                |
| COMMAND_CONFLICT         | aborted             | Concurrent write lost the optimistic-concurrency check (retry-safe) |
| DUPLICATE_REQUEST        | already-exists      | Only used when the original result cannot be replayed               |
| RATE_LIMITED             | resource-exhausted  | Too many requests                                                   |
| FACE_CAPACITY            | failed-precondition | Max face users reached                                              |
| FACE_REQUEST_ACTIVE      | already-exists      | Another face request in flight                                      |
| FACE_SERVICE_UNAVAILABLE | failed-precondition | Gateway reports FaceService not RUNNING                             |
| CONSENT_REQUIRED         | failed-precondition | `consentConfirmed` false                                            |
| LAST_ADMIN               | failed-precondition | Would remove last ADMIN                                             |
| INTERNAL                 | internal            | Unexpected                                                          |

Command `errorCode` values stored on commands are in DB §2.7.

## 7. Timeouts, retry, idempotency and concurrency

- **Client timeout:** callable timeout 15 s (client). On client timeout, the client **must not assume failure**: it re-queries by `clientRequestId` (replay returns the original result) before retrying.
- **Retry:** clients retry only idempotent operations, with the same `clientRequestId`, exponential backoff (1 s, 2 s, 4 s; max 3). Never auto-retry after `FORBIDDEN`, `INVALID_ARGUMENT`, `ACTION_*`.
- **Idempotency:** Functions store `clientRequestId → result` for 10 min per user; replay returns the stored result. Gateway processes each `commandId` at most once (processed-ID store) and the node dedupes by `commandId` (MQTT §8).
- **Concurrency:** per-device optimistic concurrency via `desiredState.version` in a transaction. Two requests in flight for the same device: later `issuedAt` wins; the earlier PENDING/SENT command that has not been acked becomes FAILED(`SUPERSEDED`). If the earlier command was already SENT, the gateway still lets the node execute in order (seq), and final `reportedState` is the truth.
- **Expiry:** sweeper (every 30 s) moves PENDING/SENT past `expiresAt` to EXPIRED / past `ackDeadline` to TIMEOUT.
- **Rate limit:** 30 commands/min/user, 5 face requests/min/user.

## 8. Gateway-to-backend operations (GW-WRITE)

The gateway uses a custom-token identity (OP-GW-001/002) and rules-restricted writes:

| ID       | Operation                       | Path                                                                                                                                     | Notes                        |
| -------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| GWOP-001 | Subscribe to new commands       | `/commands` where `status=PENDING`                                                                                                       | child_added                  |
| GWOP-002 | Update command status           | `/commands/{id}` (`status`,`sentAt`,`ackedAt`,`errorCode`,`resultState`,`updatedAt`)                                                     | valid transitions only       |
| GWOP-003 | Report device state             | `/devices/{id}/reportedState`, `connection`, `lastSeen`, `updatedAt`, clear `pendingCommandId`                                           |                              |
| GWOP-004 | Report sensor reading           | `/sensors/{id}/reading`, `lastSeen`, `updatedAt`                                                                                         | schema + range checked first |
| GWOP-005 | Append telemetry history        | `/telemetryHistory/raw/...`, `/motion/...`                                                                                               | ≤ 1 point/min/sensor         |
| GWOP-006 | Heartbeat/diagnostics           | `/system/gateway`, `/system/faceService`, `/system/nodes/{id}`                                                                           | every 15 s                   |
| GWOP-007 | Create access event             | `/accessEvents/{eventId}` create-only                                                                                                    | idempotent                   |
| GWOP-008 | Subscribe to face requests      | `/faceRequests` where `status=QUEUED`                                                                                                    |                              |
| GWOP-009 | Update face request / face user | `/faceRequests/{id}` status/progress; `/faceUsers/{id}` `status`,`sampleCount`,`modelVersion`,`enrolledAt`; delete on confirmed deletion | only Pi-confirmed            |
| GWOP-010 | Create system event             | `/systemEvents/{id}`                                                                                                                     |                              |

The gateway applies an **outbound denylist filter** (SEC-006) before every write.

## 9. Audit logging

Audited actions (`auditLogs.action`): `LOGIN_SESSION_REVOKED`, `DEVICE_COMMAND_SENT`, `FACE_ENROLL_REQUESTED`, `FACE_ACTIVATION_REQUESTED`, `FACE_DELETE_REQUESTED`, `FACE_REQUEST_CANCELLED`, `MEMBER_INVITED`, `MEMBER_ROLE_CHANGED`, `MEMBER_STATUS_CHANGED`, `AUTOMATION_UPSERTED`, `AUTOMATION_ENABLED_CHANGED`, `AUTOMATION_DELETED`, `SETTINGS_UPDATED`, `ACCESS_EXPORTED`, `GATEWAY_PROVISIONING_CODE_CREATED`, `GATEWAY_CREDENTIALS_ISSUED`, `GATEWAY_CREDENTIALS_REFRESHED`, `PERMISSION_DENIED` (for rejected privileged calls). Face confirmations from the Pi are recorded as `FACE_ENROLL_CONFIRMED`, `FACE_ACTIVATION_CONFIRMED`, `FACE_DELETE_CONFIRMED` by FN on gateway status change.

## 10. Mapping API ↔ MQTT ↔ Database

| Concept               | API/DB field                                                                       | MQTT topic/field                                                                                                           | Rule                                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Command identity      | `commands.commandId`                                                               | `cmd.commandId`, `ack.commandId`                                                                                           | same ULID                                                                                                                                                 |
| Requested state       | `commands.params.power`, `devices.desiredState.power`                              | `cmd.params.power`                                                                                                         | `ON`/`OFF`                                                                                                                                                |
| Command timing        | `expiresAt`, `ackDeadline` (epoch ms)                                              | `cmd.expiresAt` (absolute epoch ms UTC when NTP-synced) + `cmd.ttlMs` (relative upper bound `expiresAt − now` at publish)  | node rejects if NTP-synced `now > expiresAt` OR `now − recv > ttlMs`; `cleanSession=true` prevents broker queue extension                                 |
| Ack                   | `commands.status`, `ackedAt`, `resultState.power`, `errorCode` (omitted when null) | `ack.result` (`OK`/`REJECTED`/`FAILED`/`DUPLICATE`), `ack.state.power`, `ack.errorCode` (`null` in MQTT → omitted in RTDB) | `OK→SUCCESS`; `REJECTED/FAILED→FAILED(errorCode)`; `DUPLICATE`→ treated as the original result; out-of-order `desiredVersion` ignored for state overwrite |
| Reported device state | `devices.reportedState.power`                                                      | `state.power` (retained)                                                                                                   |                                                                                                                                                           |
| Temperature           | `sensors.reading.value` (TEMPERATURE)                                              | `telemetry.temperatureC`                                                                                                   | °C                                                                                                                                                        |
| Humidity              | `sensors.reading.value` (HUMIDITY)                                                 | `telemetry.humidityPct`                                                                                                    | %                                                                                                                                                         |
| Reading quality       | `reading.quality`                                                                  | `telemetry.quality`                                                                                                        | `VALID`/`INVALID`                                                                                                                                         |
| Motion                | `sensors.reading.state`                                                            | `motion.state`                                                                                                             | `MOTION`/`CLEAR`                                                                                                                                          |
| Node connection       | `system/nodes/*.status`, `devices.connection`                                      | `node/{id}/status.online`, LWT                                                                                             | `true→ONLINE`, `false→OFFLINE`                                                                                                                            |
| Heartbeat             | `lastSeen`                                                                         | `heartbeat.ts` (gateway receive time used)                                                                                 |                                                                                                                                                           |
| Recognition           | `accessEvents.recognition.*`                                                       | `security/event.decision.*` (face-edge `Decision`)                                                                         | `accepted→ACCEPTED`, `rejected→REJECTED`, `reason` verbatim                                                                                               |
| Authorization         | `accessEvents.authorization.*`                                                     | `security/event.authorization.*`                                                                                           | Access Controller output                                                                                                                                  |
| Actuator              | `accessEvents.actuator.result`                                                     | `door/ack.result`                                                                                                          | `NOT_ATTEMPTED` if no command; `UNAVAILABLE` if door hardware TBD                                                                                         |
| Door state            | `accessEvents.doorState.*`, `devices(door-01).reportedState`                       | `door/status.lock/position`                                                                                                | UNKNOWN if absent                                                                                                                                         |
| Face request          | `faceRequests.*`                                                                   | `face/cmd`, `face/ack`, `face/progress` (loopback, no biometric data)                                                      | see MQTT §6                                                                                                                                               |
| Face user id          | `faceUsers.faceUserId`                                                             | `face/cmd.faceUserId` = FaceService `user_id`                                                                              | identical string                                                                                                                                          |
