# DATABASE SCHEMA (shared logical model – Firebase Realtime Database)

Status: DRAFT V0.1.1-dev, PENDING USER APPROVAL. One logical model for Website, Backend (Functions) and IoT Gateway; a future Android client reuses it unchanged. Machine-readable schemas will be created in Phase 1 under `contracts/` and must match this document (SYS-NFR-012).

## 1. Conventions

| Topic             | Rule                                                                                                                                                                                                                                                                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema versioning | Every top-level document has `schemaVersion` (integer, current `1`). Additive changes keep the version; breaking changes bump it with a migration (§9).                                                                                                                                                                                                   |
| Timestamp format  | **Epoch milliseconds UTC, integer** (`ts`, `*At`, `lastSeen`). The gateway converts ISO-8601 values from FaceService (`Decision.timestamp`) to epoch ms. Server-authoritative times use `ServerValue.TIMESTAMP`/Functions clock.                                                                                                                          |
| Identifiers       | `commandId`, `requestId`, `notificationId`, `auditId`, `systemEventId`: ULID (26 chars Crockford base32). `eventId` (accessEvents): UUID v4 from FaceService `Decision.event_id`. `deviceId`, `sensorId`, `nodeId`, `gatewayId`: lowercase slug `[a-z0-9-]{3,40}` (e.g. `lamp-01`). `faceUserId`: `fu_` + ULID. `homeId`: slug. `uid`: Firebase Auth uid. |
| Enumerations      | UPPER_SNAKE_CASE strings. FaceService values (`accepted`, `below_threshold`…) are preserved verbatim only inside `accessEvents.recognition.reason`; `recognition.result` is normalised to `ACCEPTED`/`REJECTED`.                                                                                                                                          |
| Nullable          | RTDB cannot store `null`; a nullable field is **omitted** when null. "Nullable = yes" below means "may be absent".                                                                                                                                                                                                                                        |
| Booleans/numbers  | JSON types, no stringly typed values. Temperature °C, humidity %RH (0–100).                                                                                                                                                                                                                                                                               |
| Data ownership    | Each field has exactly one producer (table "Producer"). A consumer must never write a field it does not own.                                                                                                                                                                                                                                              |

Roles in access columns: ADMIN, MEMBER, VIEWER, GW (gateway principal), FN (Cloud Functions/Admin SDK), SELF (the user), CLIENT (any authenticated home member).

## 2. Entities

All home data is under `/homes/{homeId}/…`. Field tables: _Req_ = required, _Null_ = may be absent.

### 2.1 users – `/users/{uid}`

Producer: FN (create), SELF (preferences). Consumer: Website. Read: SELF; ADMIN of same home via FN. Write: SELF (`displayName`, `locale`, `theme`), FN (others). Retention: until account deletion.

| Field         | Type   | Req | Null | Default  | Allowed / validation         |
| ------------- | ------ | --- | ---- | -------- | ---------------------------- |
| uid           | string | Y   | N    | –        | equals path key              |
| displayName   | string | Y   | N    | –        | 1–60 chars, no control chars |
| email         | string | Y   | N    | –        | valid email, lowercase       |
| locale        | string | Y   | N    | `vi`     | `vi`, `en`                   |
| theme         | string | Y   | N    | `system` | `light`, `dark`, `system`    |
| homeId        | string | Y   | N    | –        | existing home                |
| createdAt     | number | Y   | N    | –        | epoch ms                     |
| schemaVersion | number | Y   | N    | 1        | integer                      |

```json
{
  "uid": "u_9aXk2",
  "displayName": "Nguyen An",
  "email": "an@example.com",
  "locale": "vi",
  "theme": "system",
  "homeId": "home-01",
  "createdAt": 1765599000000,
  "schemaVersion": 1
}
```

### 2.2 homes – `/homes/{homeId}/profile`

Producer: FN. Consumer: all. Read: CLIENT. Write: FN (via `OP-SET-001`, ADMIN). Retention: permanent.

| Field                       | Type   | Req | Null | Default            | Allowed / validation                 |
| --------------------------- | ------ | --- | ---- | ------------------ | ------------------------------------ |
| homeId                      | string | Y   | N    | –                  | equals path                          |
| name                        | string | Y   | N    | –                  | 1–60 chars                           |
| timezone                    | string | Y   | N    | `Asia/Ho_Chi_Minh` | IANA name                            |
| settings.staleSeconds       | number | Y   | N    | 30                 | 10–600                               |
| settings.commandTtlMs       | number | Y   | N    | 15000              | 3000–60000                           |
| settings.ackDeadlineMs      | number | Y   | N    | 10000              | 3000–60000, ≤ commandTtlMs           |
| settings.telemetryIntervalS | number | Y   | N    | 10                 | 2–300 (DHT22 minimum sampling ≈ 2 s) |
| createdAt                   | number | Y   | N    | –                  | epoch ms                             |
| schemaVersion               | number | Y   | N    | 1                  |                                      |

```json
{
  "homeId": "home-01",
  "name": "My Home",
  "timezone": "Asia/Ho_Chi_Minh",
  "settings": {
    "staleSeconds": 30,
    "commandTtlMs": 15000,
    "ackDeadlineMs": 10000,
    "telemetryIntervalS": 10
  },
  "createdAt": 1765599000000,
  "schemaVersion": 1
}
```

### 2.3 members – `/homes/{homeId}/members/{uid}`

Producer: FN. Consumer: FN, Website (ADMIN). Read: ADMIN; SELF (own). Write: FN only. Retention: until removed.

| Field         | Type   | Req | Null | Default  | Allowed / validation          |
| ------------- | ------ | --- | ---- | -------- | ----------------------------- |
| uid           | string | Y   | N    | –        |                               |
| role          | string | Y   | N    | `VIEWER` | `ADMIN`,`MEMBER`,`VIEWER`     |
| status        | string | Y   | N    | `ACTIVE` | `ACTIVE`,`DISABLED`,`INVITED` |
| invitedBy     | string | N   | Y    | –        | uid                           |
| createdAt     | number | Y   | N    | –        |                               |
| updatedAt     | number | Y   | N    | –        |                               |
| lastLoginAt   | number | N   | Y    | –        |                               |
| schemaVersion | number | Y   | N    | 1        |                               |

```json
{
  "uid": "u_9aXk2",
  "role": "ADMIN",
  "status": "ACTIVE",
  "createdAt": 1765599000000,
  "updatedAt": 1765599000000,
  "schemaVersion": 1
}
```

### 2.4 system – `/homes/{homeId}/system/{gateway|faceService|nodes/{nodeId}}`

Producer: GW. Consumer: Website diagnostics, FN presence checker. Read: ADMIN (full), MEMBER (status summary fields: `status`, `lastSeen`). Write: GW; FN may set `status=OFFLINE` (stale presence job). Retention: latest only (history via `systemEvents`).

Gateway node `/system/gateway`:

| Field           | Type    | Req | Null | Default   | Allowed / validation                                |
| --------------- | ------- | --- | ---- | --------- | --------------------------------------------------- |
| gatewayId       | string  | Y   | N    | –         | slug                                                |
| status          | string  | Y   | N    | `UNKNOWN` | `ONLINE`,`OFFLINE`,`UNKNOWN`                        |
| lastSeen        | number  | Y   | N    | –         | epoch ms                                            |
| updatedAt       | number  | Y   | N    | –         |                                                     |
| version         | string  | N   | Y    | –         | semver                                              |
| mqttBrokerUp    | boolean | N   | Y    | –         | measured                                            |
| cpuTempC        | number  | N   | Y    | –         | −20..120, only if reported                          |
| memUsedMb       | number  | N   | Y    | –         | ≥ 0, only if reported                               |
| memTotalMb      | number  | N   | Y    | –         |                                                     |
| throttledFlags  | string  | N   | Y    | –         | hex from `vcgencmd get_throttled`, only if reported |
| eventQueueDepth | number  | N   | Y    | –         | ≥ 0                                                 |
| schemaVersion   | number  | Y   | N    | 1         |                                                     |

`/system/faceService`: `state` (`RUNNING`,`STOPPED`,`ERROR`,`UNKNOWN`; required), `modelVersion` (string, optional), `lastDecisionAt`, `lastLatencyMs`, `activeUsers` (number), `updatedAt`, `schemaVersion`.
`/system/nodes/{nodeId}`: `nodeId`, `type` (`ESP32C3`), `status`, `lastSeen`, `fwVersion` (optional), `rssiDbm` (optional), `updatedAt`, `schemaVersion`.

```json
{
  "gatewayId": "gw-01",
  "status": "ONLINE",
  "lastSeen": 1765600010000,
  "updatedAt": 1765600010000,
  "version": "0.1.0",
  "mqttBrokerUp": true,
  "cpuTempC": 52.1,
  "memUsedMb": 410,
  "memTotalMb": 920,
  "throttledFlags": "0x0",
  "eventQueueDepth": 0,
  "schemaVersion": 1
}
```

(The values in this example are illustrative fixture data, not measurements.)

### 2.5 sensors – `/homes/{homeId}/sensors/{sensorId}`

Hardware: DHT22 (temperature, humidity), HC-SR501 PIR (motion). Producer: GW (reading) / FN (registry fields). Consumer: Website. Read: CLIENT. Write: GW (reading, lastSeen, updatedAt); FN (registry). Retention: latest only (history in telemetryHistory).

| Field              | Type    | Req | Null | Default   | Allowed / validation                                                                          |
| ------------------ | ------- | --- | ---- | --------- | --------------------------------------------------------------------------------------------- |
| sensorId           | string  | Y   | N    | –         | slug                                                                                          |
| nodeId             | string  | Y   | N    | –         | existing node                                                                                 |
| kind               | string  | Y   | N    | –         | `TEMPERATURE`,`HUMIDITY`,`MOTION`                                                             |
| model              | string  | Y   | N    | –         | `DHT22`,`HC-SR501`                                                                            |
| name               | string  | Y   | N    | –         | 1–60                                                                                          |
| unit               | string  | N   | Y    | –         | `C`, `PERCENT` (omitted for MOTION)                                                           |
| enabled            | boolean | Y   | N    | true      |                                                                                               |
| reading.value      | number  | N   | Y    | –         | TEMPERATURE −40..80; HUMIDITY 0..100 (DHT22 datasheet range – verify against the actual part) |
| reading.state      | string  | N   | Y    | –         | MOTION only: `MOTION`,`CLEAR`                                                                 |
| reading.quality    | string  | Y   | N    | `UNKNOWN` | `VALID`,`INVALID`,`UNKNOWN`                                                                   |
| reading.measuredAt | number  | N   | Y    | –         | epoch ms, gateway receive time                                                                |
| lastSeen           | number  | Y   | N    | –         | epoch ms of last message of any kind                                                          |
| updatedAt          | number  | Y   | N    | –         |                                                                                               |
| schemaVersion      | number  | Y   | N    | 1         |                                                                                               |

```json
{
  "sensorId": "sensor-temp-01",
  "nodeId": "node-esp32c3-01",
  "kind": "TEMPERATURE",
  "model": "DHT22",
  "name": "Living room temperature",
  "unit": "C",
  "enabled": true,
  "reading": { "value": 27.4, "quality": "VALID", "measuredAt": 1765600000000 },
  "lastSeen": 1765600000000,
  "updatedAt": 1765600000000,
  "schemaVersion": 1
}
```

### 2.6 devices – `/homes/{homeId}/devices/{deviceId}`

Types: `LAMP`, `FAN` (controllable, via MOSFET on the ESP32 node), `DOOR_LOCK` (read-only in MVP; hardware TBD). Producers: FN (registry, `desiredState`), GW (`reportedState`, `connection`, `lastSeen`). Consumer: Website. Read: CLIENT (DOOR_LOCK: ADMIN, MEMBER). Write: as producers; clients never write.

| Field                      | Type    | Req | Null | Default     | Allowed / validation                                                                                                        |
| -------------------------- | ------- | --- | ---- | ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| deviceId                   | string  | Y   | N    | –           | slug                                                                                                                        |
| type                       | string  | Y   | N    | –           | `LAMP`,`FAN`,`DOOR_LOCK`                                                                                                    |
| name                       | string  | Y   | N    | –           | 1–60                                                                                                                        |
| nodeId                     | string  | Y   | N    | –           | node that drives it                                                                                                         |
| controllable               | boolean | Y   | N    | –           | false for DOOR_LOCK in MVP                                                                                                  |
| hardwareStatus             | string  | Y   | N    | `CONFIRMED` | `CONFIRMED`,`TBD` (DOOR_LOCK = `TBD`)                                                                                       |
| desiredState.power         | string  | N   | Y    | –           | `ON`,`OFF` (LAMP/FAN only)                                                                                                  |
| desiredState.version       | number  | N   | Y    | –           | integer, monotonic per device                                                                                               |
| desiredState.commandId     | string  | N   | Y    | –           | ULID of command that set it                                                                                                 |
| desiredState.updatedAt     | number  | N   | Y    | –           |                                                                                                                             |
| desiredState.requestedBy   | string  | N   | Y    | –           | uid or `automation:{ruleId}`                                                                                                |
| reportedState.power        | string  | N   | Y    | –           | `ON`,`OFF`,`UNKNOWN` (LAMP/FAN)                                                                                             |
| reportedState.lock         | string  | N   | Y    | –           | `LOCKED`,`UNLOCKED`,`UNKNOWN` (DOOR_LOCK)                                                                                   |
| reportedState.position     | string  | N   | Y    | –           | `CLOSED`,`OPEN`,`UNKNOWN` (DOOR_LOCK)                                                                                       |
| reportedState.ackCommandId | string  | N   | Y    | –           | last acknowledged command                                                                                                   |
| reportedState.ackVersion   | number  | N   | Y    | –           | `desiredState.version` of last acknowledged command (guards against out-of-order acks)                                      |
| reportedState.feedbackMode | string  | Y   | N    | `OPEN_LOOP` | `OPEN_LOOP` (GPIO/MOSFET output only; default for confirmed lamp/fan hardware), `LOAD_SENSE` (physical load sensor present) |
| reportedState.reportedAt   | number  | N   | Y    | –           | epoch ms                                                                                                                    |
| connection                 | string  | Y   | N    | `UNKNOWN`   | `ONLINE`,`OFFLINE`,`UNKNOWN`                                                                                                |
| pendingCommandId           | string  | N   | Y    | –           | present while a command is PENDING/SENT                                                                                     |
| lastSeen                   | number  | Y   | N    | –           | **mandatory**                                                                                                               |
| updatedAt                  | number  | Y   | N    | –           | **mandatory**                                                                                                               |
| schemaVersion              | number  | Y   | N    | 1           |                                                                                                                             |

```json
{
  "deviceId": "lamp-01",
  "type": "LAMP",
  "name": "Living room lamp",
  "nodeId": "node-esp32c3-01",
  "controllable": true,
  "hardwareStatus": "CONFIRMED",
  "desiredState": {
    "power": "ON",
    "version": 42,
    "commandId": "01JABCDEFGHJKMNPQRSTVWXYZ0",
    "updatedAt": 1765599985000,
    "requestedBy": "u_9aXk2"
  },
  "reportedState": {
    "power": "OFF",
    "ackCommandId": "01JABCDEFGHJKMNPQRSTVWXYY9",
    "ackVersion": 41,
    "feedbackMode": "OPEN_LOOP",
    "reportedAt": 1765599900000
  },
  "connection": "ONLINE",
  "pendingCommandId": "01JABCDEFGHJKMNPQRSTVWXYZ0",
  "lastSeen": 1765599990000,
  "updatedAt": 1765599985000,
  "schemaVersion": 1
}
```

```json
{
  "deviceId": "door-01",
  "type": "DOOR_LOCK",
  "name": "Front door",
  "nodeId": "node-door-tbd",
  "controllable": false,
  "hardwareStatus": "TBD",
  "reportedState": { "lock": "UNKNOWN", "position": "UNKNOWN", "feedbackMode": "OPEN_LOOP" },
  "connection": "UNKNOWN",
  "lastSeen": 0,
  "updatedAt": 1765599000000,
  "schemaVersion": 1
}
```

### 2.7 commands – `/homes/{homeId}/commands/{commandId}`

Producer: FN (create), GW (status transitions). Consumer: Website, GW. Read: ADMIN all; MEMBER own; VIEWER none. Write: FN create; GW update allowed fields only (`status`, `sentAt`, `ackedAt`, `errorCode`, `resultState`, `updatedAt`) with valid transition. Retention: 30 d.

| Field             | Type   | Req | Null | Default   | Allowed / validation                                                                                                                     |
| ----------------- | ------ | --- | ---- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| commandId         | string | Y   | N    | –         | ULID                                                                                                                                     |
| deviceId          | string | Y   | N    | –         | controllable device                                                                                                                      |
| action            | string | Y   | N    | –         | `SET_POWER`                                                                                                                              |
| params.power      | string | Y   | N    | –         | `ON`,`OFF`                                                                                                                               |
| status            | string | Y   | N    | `PENDING` | `PENDING`,`SENT`,`SUCCESS`,`FAILED`,`TIMEOUT`,`EXPIRED`                                                                                  |
| errorCode         | string | N   | Y    | –         | `DEVICE_BUSY`,`INVALID_PARAMS`,`HW_FAULT`,`UNSUPPORTED`,`SUPERSEDED`,`CANCELLED`,`DEVICE_OFFLINE`,`REJECTED_BY_DEVICE`,`EXPIRED_AT_NODE` |
| source            | string | Y   | N    | `USER`    | `USER`,`AUTOMATION`                                                                                                                      |
| issuedBy          | string | Y   | N    | –         | uid or `automation:{ruleId}`                                                                                                             |
| clientRequestId   | string | N   | Y    | –         | UUID, idempotency key                                                                                                                    |
| desiredVersion    | number | Y   | N    | –         | `desiredState.version` set by this command                                                                                               |
| issuedAt          | number | Y   | N    | –         | server time                                                                                                                              |
| expiresAt         | number | Y   | N    | –         | `issuedAt + ttl`                                                                                                                         |
| ackDeadline       | number | Y   | N    | –         | `≤ expiresAt`                                                                                                                            |
| sentAt            | number | N   | Y    | –         |                                                                                                                                          |
| ackedAt           | number | N   | Y    | –         |                                                                                                                                          |
| resultState.power | string | N   | Y    | –         | device-reported after execution                                                                                                          |
| updatedAt         | number | Y   | N    | –         |                                                                                                                                          |
| schemaVersion     | number | Y   | N    | 1         |                                                                                                                                          |

```json
{
  "commandId": "01JABCDEFGHJKMNPQRSTVWXYZ0",
  "deviceId": "lamp-01",
  "action": "SET_POWER",
  "params": { "power": "ON" },
  "status": "SENT",
  "source": "USER",
  "issuedBy": "u_9aXk2",
  "clientRequestId": "6f1c2b1e-4c1c-4e0f-9a7b-3f0e8f2d1a11",
  "desiredVersion": 42,
  "issuedAt": 1765599985000,
  "expiresAt": 1765600000000,
  "ackDeadline": 1765599995000,
  "sentAt": 1765599985400,
  "updatedAt": 1765599985400,
  "schemaVersion": 1
}
```

### 2.8 faceUsers – `/homes/{homeId}/faceUsers/{faceUserId}`

**Metadata only.** Producer: FN (create, request flags), GW (confirmed status). Consumer: Website. Read: ADMIN full; MEMBER (`displayName`, `status`). Write: FN create/`pendingRequestId`; GW status fields. Retention: until Pi-confirmed deletion.

| Field                 | Type   | Req | Null | Default              | Allowed / validation                                                            |
| --------------------- | ------ | --- | ---- | -------------------- | ------------------------------------------------------------------------------- |
| faceUserId            | string | Y   | N    | –                    | `fu_`+ULID; **also the `user_id` passed to FaceService**                        |
| displayName           | string | Y   | N    | –                    | 1–60, charset `[\p{L}\p{N} _'.-]`                                               |
| status                | string | Y   | N    | `PENDING_ENROLLMENT` | `PENDING_ENROLLMENT`,`ACTIVE`,`INACTIVE`,`PENDING_DELETION`,`ENROLLMENT_FAILED` |
| linkedUid             | string | N   | Y    | –                    | member uid                                                                      |
| sampleCount           | number | N   | Y    | –                    | integer ≥ 0, reported by Pi                                                     |
| modelVersion          | string | N   | Y    | –                    | reported by Pi                                                                  |
| consentRecordedAt     | number | Y   | N    | –                    |                                                                                 |
| consentRecordedBy     | string | Y   | N    | –                    | ADMIN uid                                                                       |
| enrolledAt            | number | N   | Y    | –                    |                                                                                 |
| pendingRequestId      | string | N   | Y    | –                    | ULID of in-flight request                                                       |
| createdAt / updatedAt | number | Y   | N    | –                    |                                                                                 |
| schemaVersion         | number | Y   | N    | 1                    |                                                                                 |

Forbidden anywhere: `image`, `photo`, `embedding`, `vector`, `template`, `faceData`.

```json
{
  "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
  "displayName": "Nguyen An",
  "status": "ACTIVE",
  "sampleCount": 7,
  "modelVersion": "tbd-untrained",
  "consentRecordedAt": 1765590000000,
  "consentRecordedBy": "u_9aXk2",
  "enrolledAt": 1765591000000,
  "createdAt": 1765589000000,
  "updatedAt": 1765591000000,
  "schemaVersion": 1
}
```

(The model version string is placeholder fixture text.)

### 2.8b faceRequests – `/homes/{homeId}/faceRequests/{requestId}` (supporting entity)

Producer: FN (create), GW (progress/result). Read: ADMIN. Retention: 90 d.

| Field                                | Type    | Req | Null | Default  | Allowed / validation                                                                                           |
| ------------------------------------ | ------- | --- | ---- | -------- | -------------------------------------------------------------------------------------------------------------- |
| requestId                            | string  | Y   | N    | –        | ULID                                                                                                           |
| type                                 | string  | Y   | N    | –        | `ENROLL`,`SET_ACTIVE`,`DELETE`                                                                                 |
| faceUserId                           | string  | Y   | N    | –        |                                                                                                                |
| active                               | boolean | N   | Y    | –        | for `SET_ACTIVE`                                                                                               |
| status                               | string  | Y   | N    | `QUEUED` | `QUEUED`,`AWAITING_SUBJECT`,`IN_PROGRESS`,`COMPLETED`,`FAILED`,`CANCELLED`,`EXPIRED`                           |
| progress.step                        | string  | N   | Y    | –        | `LOOK_STRAIGHT`,`TURN_LEFT`,`TURN_RIGHT`,`LOOK_UP`,`LOOK_DOWN` (if the Pi exposes progress – DEP-02)           |
| progress.collected / progress.target | number  | N   | Y    | –        | integers                                                                                                       |
| failureReason                        | string  | N   | Y    | –        | `LOW_QUALITY`,`DUPLICATE_SUSPECTED`,`CAPACITY`,`TIMEOUT`,`CANCELLED`,`FACESERVICE_UNAVAILABLE`,`VERIFY_FAILED` |
| requestedBy                          | string  | Y   | N    | –        | ADMIN uid                                                                                                      |
| createdAt / expiresAt                | number  | Y   | N    | –        | `expiresAt = createdAt + 300000` default                                                                       |
| completedAt                          | number  | N   | Y    | –        |                                                                                                                |
| confirmedBy                          | string  | N   | Y    | –        | `GATEWAY` (only value)                                                                                         |
| schemaVersion                        | number  | Y   | N    | 1        |                                                                                                                |

```json
{
  "requestId": "01JABCDEFGHJKMNPQRSTVWXY11",
  "type": "ENROLL",
  "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
  "status": "IN_PROGRESS",
  "progress": { "step": "TURN_LEFT", "collected": 2, "target": 5 },
  "requestedBy": "u_9aXk2",
  "createdAt": 1765589000000,
  "expiresAt": 1765589300000,
  "schemaVersion": 1
}
```

### 2.9 accessEvents – `/homes/{homeId}/accessEvents/{eventId}`

Producer: GW (create only, idempotent by `eventId`). Consumer: Website. Read: ADMIN full; MEMBER without `score`,`margin`; VIEWER none. Write: GW create (no update/delete). Retention: 90 d.

| Field                    | Type   | Req | Null | Default   | Allowed / validation                                                              |
| ------------------------ | ------ | --- | ---- | --------- | --------------------------------------------------------------------------------- |
| eventId                  | string | Y   | N    | –         | UUID (FaceService `event_id`)                                                     |
| ts                       | number | Y   | N    | –         | epoch ms                                                                          |
| gatewayId                | string | Y   | N    | –         |                                                                                   |
| faceUserId               | string | N   | Y    | –         | absent for unknown person                                                         |
| recognition.result       | string | Y   | N    | –         | `ACCEPTED`,`REJECTED`                                                             |
| recognition.reason       | string | Y   | N    | –         | `ok`,`below_threshold`,`low_margin`,`inactive`,`expired`,`low_quality`,`cooldown` |
| recognition.score        | number | N   | Y    | –         | float                                                                             |
| recognition.margin       | number | N   | Y    | –         | float                                                                             |
| recognition.latencyMs    | number | N   | Y    | –         | integer ≥ 0                                                                       |
| recognition.modelVersion | string | N   | Y    | –         |                                                                                   |
| authorization.result     | string | Y   | N    | –         | `GRANTED`,`DENIED`,`NOT_EVALUATED`                                                |
| authorization.reason     | string | Y   | N    | –         | `OK`,`USER_INACTIVE`,`RECOGNITION_REJECTED`,`CONTROLLER_DISABLED`,`FAIL_CLOSED`   |
| actuator.result          | string | Y   | N    | –         | `NOT_ATTEMPTED`,`COMMANDED`,`ACKED`,`FAILED`,`TIMEOUT`,`UNAVAILABLE`              |
| actuator.updatedAt       | number | N   | Y    | –         |                                                                                   |
| doorState.lock           | string | Y   | N    | `UNKNOWN` | `LOCKED`,`UNLOCKED`,`UNKNOWN`                                                     |
| doorState.position       | string | Y   | N    | `UNKNOWN` | `CLOSED`,`OPEN`,`UNKNOWN`                                                         |
| doorState.observedAt     | number | N   | Y    | –         |                                                                                   |
| schemaVersion            | number | Y   | N    | 1         |                                                                                   |

```json
{
  "eventId": "3f2b8a52-7f2e-4a56-9d0f-1b8d3c4a5e61",
  "ts": 1765600100000,
  "gatewayId": "gw-01",
  "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
  "recognition": {
    "result": "ACCEPTED",
    "reason": "ok",
    "score": 0.71,
    "margin": 0.18,
    "latencyMs": 640,
    "modelVersion": "tbd-untrained"
  },
  "authorization": { "result": "GRANTED", "reason": "OK" },
  "actuator": { "result": "UNAVAILABLE" },
  "doorState": { "lock": "UNKNOWN", "position": "UNKNOWN" },
  "schemaVersion": 1
}
```

(Fixture only – not a measurement.)

### 2.10 automation – `/homes/{homeId}/automation/{ruleId}` (P1)

Producer: FN. Consumer: Website, GW (evaluates, ADR-014). Read: ADMIN, MEMBER. Write: FN. Retention: until deleted.

| Field                 | Type            | Req | Null | Default          | Allowed / validation                                                       |
| --------------------- | --------------- | --- | ---- | ---------------- | -------------------------------------------------------------------------- |
| ruleId                | string          | Y   | N    | –                | ULID                                                                       |
| name                  | string          | Y   | N    | –                | 1–60                                                                       |
| enabled               | boolean         | Y   | N    | false            | rules start disabled                                                       |
| trigger.type          | string          | Y   | N    | –                | `TEMPERATURE_ABOVE`,`MOTION_DETECTED`,`SCHEDULE`                           |
| trigger.sensorId      | string          | N   | Y    | –                | for sensor triggers                                                        |
| trigger.threshold     | number          | N   | Y    | –                | TEMPERATURE −40..80                                                        |
| trigger.cron          | string          | N   | Y    | –                | 5-field cron for SCHEDULE                                                  |
| action.type           | string          | Y   | N    | `DEVICE_COMMAND` | `DEVICE_COMMAND` (LAMP/FAN only; `DOOR_LOCK`/unlock forbidden), `NOTIFY`   |
| action.deviceId       | string          | N   | Y    | –                | required when `action.type=DEVICE_COMMAND`; LAMP/FAN only                  |
| action.power          | string          | N   | Y    | –                | required when `action.type=DEVICE_COMMAND`; `ON`,`OFF`                     |
| action.notifyTitleKey | string          | N   | Y    | –                | required when `action.type=NOTIFY`                                         |
| action.notifySeverity | string          | N   | Y    | –                | `INFO`,`WARNING`,`CRITICAL` (for `NOTIFY`)                                 |
| priority              | number          | Y   | N    | 50               | 1–100, higher wins on conflict                                             |
| cooldownSeconds       | number          | Y   | N    | 300              | ≥ 60                                                                       |
| manualOverrideSeconds | number          | Y   | N    | 600              | ≥ 0                                                                        |
| offlinePolicy         | string          | Y   | N    | `GATEWAY`        | `GATEWAY`,`CLOUD_ONLY`                                                     |
| lastRunAt             | number          | N   | Y    | –                |                                                                            |
| lastResult            | string          | N   | Y    | –                | `SUCCESS`,`FAILED`,`SKIPPED_COOLDOWN`,`SKIPPED_OVERRIDE`,`SKIPPED_OFFLINE` |
| createdBy / updatedAt | string / number | Y   | N    | –                |                                                                            |
| schemaVersion         | number          | Y   | N    | 1                |                                                                            |

```json
{
  "ruleId": "01JABCDEFGHJKMNPQRSTVWXY22",
  "name": "Fan on when hot",
  "enabled": false,
  "trigger": { "type": "TEMPERATURE_ABOVE", "sensorId": "sensor-temp-01", "threshold": 30 },
  "action": { "type": "DEVICE_COMMAND", "deviceId": "fan-01", "power": "ON" },
  "priority": 50,
  "cooldownSeconds": 300,
  "manualOverrideSeconds": 600,
  "offlinePolicy": "GATEWAY",
  "createdBy": "u_9aXk2",
  "updatedAt": 1765599000000,
  "schemaVersion": 1
}
```

### 2.11 telemetryHistory – `/homes/{homeId}/telemetryHistory/…`

Producer: GW (raw, ≤ 1 point/min/sensor), FN (hourly aggregates). Read: CLIENT. Write: GW/FN. Retention: raw 7 d, hourly 400 d.

- Raw: `/telemetryHistory/raw/{sensorId}/{yyyymmddhh}/{ts}` → `{ "v": number, "q": "VALID" }` (INVALID readings are not stored).
- Hourly: `/telemetryHistory/hourly/{sensorId}/{yyyymmddhh}` → `{ "min", "max", "avg", "count" }` (numbers; `count` integer ≥ 1).
- Motion: `/telemetryHistory/motion/{sensorId}/{yyyymmddhh}/{ts}` → `{ "state": "MOTION"|"CLEAR" }`.

```json
{
  "raw": { "sensor-temp-01": { "2026121311": { "1765600000000": { "v": 27.4, "q": "VALID" } } } },
  "hourly": {
    "sensor-temp-01": { "2026121310": { "min": 26.8, "max": 27.9, "avg": 27.3, "count": 60 } }
  },
  "motion": { "sensor-pir-01": { "2026121311": { "1765600050000": { "state": "MOTION" } } } }
}
```

### 2.12 notifications – `/homes/{homeId}/notifications/{uid}/{notificationId}`

Producer: FN (from events). Consumer: Website (SELF). Read/Write: SELF read; SELF may update only `read`/`readAt`; create/delete FN. Retention: 30 d.

| Field              | Type    | Req | Null | Default | Allowed / validation                                                                                                         |
| ------------------ | ------- | --- | ---- | ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| notificationId     | string  | Y   | N    | –       | ULID                                                                                                                         |
| type               | string  | Y   | N    | –       | `SECURITY_ALERT`,`UNKNOWN_PERSON`,`DEVICE_OFFLINE`,`GATEWAY_OFFLINE`,`COMMAND_FAILED`,`FACE_REQUEST_RESULT`,`SYSTEM_WARNING` |
| severity           | string  | Y   | N    | `INFO`  | `INFO`,`WARNING`,`CRITICAL`                                                                                                  |
| titleKey / bodyKey | string  | Y   | N    | –       | i18n key                                                                                                                     |
| params             | object  | N   | Y    | –       | primitives only, no biometric data                                                                                           |
| refType / refId    | string  | N   | Y    | –       | e.g. `accessEvent`,`command`                                                                                                 |
| createdAt          | number  | Y   | N    | –       |                                                                                                                              |
| read               | boolean | Y   | N    | false   |                                                                                                                              |
| readAt             | number  | N   | Y    | –       |                                                                                                                              |
| schemaVersion      | number  | Y   | N    | 1       |                                                                                                                              |

```json
{
  "notificationId": "01JABCDEFGHJKMNPQRSTVWXY33",
  "type": "UNKNOWN_PERSON",
  "severity": "WARNING",
  "titleKey": "notif.unknown_person.title",
  "bodyKey": "notif.unknown_person.body",
  "params": { "count": 3 },
  "refType": "accessEvent",
  "refId": "3f2b8a52-7f2e-4a56-9d0f-1b8d3c4a5e61",
  "createdAt": 1765600110000,
  "read": false,
  "schemaVersion": 1
}
```

### 2.13 auditLogs – `/homes/{homeId}/auditLogs/{auditId}`

Producer: FN only. Consumer: Website (ADMIN). Read: ADMIN. Write: FN create; never update/delete by clients. Retention: 365 d.

| Field                 | Type   | Req | Null | Default | Allowed / validation                         |
| --------------------- | ------ | --- | ---- | ------- | -------------------------------------------- |
| auditId               | string | Y   | N    | –       | ULID                                         |
| ts                    | number | Y   | N    | –       | server time                                  |
| actorUid              | string | Y   | N    | –       | uid or `gateway:{id}` / `system`             |
| actorRole             | string | Y   | N    | –       | `ADMIN`,`MEMBER`,`VIEWER`,`GATEWAY`,`SYSTEM` |
| action                | string | Y   | N    | –       | enumerated in API_CONTRACT §9                |
| targetType / targetId | string | Y   | N    | –       |                                              |
| outcome               | string | Y   | N    | –       | `SUCCESS`,`DENIED`,`FAILED`                  |
| requestId             | string | N   | Y    | –       | `clientRequestId` or ULID                    |
| details               | object | N   | Y    | –       | non-sensitive primitives only                |
| schemaVersion         | number | Y   | N    | 1       |                                              |

```json
{
  "auditId": "01JABCDEFGHJKMNPQRSTVWXY44",
  "ts": 1765600120000,
  "actorUid": "u_9aXk2",
  "actorRole": "ADMIN",
  "action": "FACE_ENROLL_REQUESTED",
  "targetType": "faceUser",
  "targetId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
  "outcome": "SUCCESS",
  "requestId": "6f1c2b1e-4c1c-4e0f-9a7b-3f0e8f2d1a11",
  "schemaVersion": 1
}
```

### 2.14 systemEvents – `/homes/{homeId}/systemEvents/{eventId}` (supporting entity for Event Logs)

Producer: FN, GW. Read: ADMIN. Write: FN, GW (create). Retention: 90 d.

| Field         | Type   | Req | Null | Default | Allowed / validation                                         |
| ------------- | ------ | --- | ---- | ------- | ------------------------------------------------------------ |
| eventId       | string | Y   | N    | –       | ULID                                                         |
| ts            | number | Y   | N    | –       |                                                              |
| level         | string | Y   | N    | `INFO`  | `DEBUG`,`INFO`,`WARNING`,`ERROR`,`SECURITY`                  |
| source        | string | Y   | N    | –       | `FUNCTION`,`GATEWAY`,`NODE`,`WEB`                            |
| category      | string | Y   | N    | –       | `CONNECTION`,`COMMAND`,`FACE`,`ACCESS`,`AUTOMATION`,`SYSTEM` |
| code          | string | Y   | N    | –       | UPPER_SNAKE                                                  |
| messageKey    | string | Y   | N    | –       | i18n key                                                     |
| params        | object | N   | Y    | –       | primitives only                                              |
| schemaVersion | number | Y   | N    | 1       |                                                              |

```json
{
  "eventId": "01JABCDEFGHJKMNPQRSTVWXY55",
  "ts": 1765600130000,
  "level": "WARNING",
  "source": "GATEWAY",
  "category": "CONNECTION",
  "code": "NODE_OFFLINE",
  "messageKey": "event.node_offline",
  "params": { "nodeId": "node-esp32c3-01" },
  "schemaVersion": 1
}
```

## 3. Retention policy summary

| Data                                                                                                     | Retention     | Mechanism                |
| -------------------------------------------------------------------------------------------------------- | ------------- | ------------------------ |
| telemetryHistory raw                                                                                     | 7 d           | scheduled Function prune |
| telemetryHistory hourly                                                                                  | 400 d         | prune                    |
| commands                                                                                                 | 30 d          | prune                    |
| accessEvents                                                                                             | 90 d          | prune                    |
| faceRequests, systemEvents                                                                               | 90 d          | prune                    |
| notifications                                                                                            | 30 d          | prune                    |
| auditLogs                                                                                                | 365 d         | prune                    |
| users, members, homes, devices, sensors, faceUsers, automation                                           | until deleted | –                        |
| All values PROPOSED (ADR-015); face biometric data is not stored in the cloud so has no cloud retention. |

## 4. Representing pending commands and stale data

- **Pending command:** `devices/{id}.pendingCommandId` is present while the latest command is PENDING or SENT; `desiredState.version/commandId` identify what was requested. Cleared by the writer of the terminal status.
- **Sync state (derived, shared pure function `deriveSyncState`)**:
  - `SYNCED`: `connection=ONLINE`, `reportedState.power == desiredState.power` (or no desiredState), no pendingCommandId.
  - `PENDING`: `pendingCommandId` present and command not terminal.
  - `FAILED`: latest command is FAILED/TIMEOUT/EXPIRED and reported ≠ desired.
  - `UNKNOWN`: reported UNKNOWN, or connection OFFLINE/UNKNOWN, or STALE.
- **Stale:** `isStale(now, lastSeen, staleSeconds) = now − lastSeen > staleSeconds × 1000` (also for sensors). Stale data is shown as last value with a STALE badge, never as live. `now` is client time corrected by `.info/serverTimeOffset`.
- **Never** treat `desiredState` as the device state.

## 5. Data consistency rules

1. `reportedState` written only by GW; `desiredState` only by FN.
2. `desiredState.version` strictly increases; commands carry the version they set (`desiredVersion`). An out-of-order ack with `desiredVersion < reportedState.ackVersion` must **not** overwrite `reportedState` (logged in `systemEvents` as `OUT_OF_ORDER_ACK`). A late ack for the latest command after `TIMEOUT` does not alter the immutable `TIMEOUT` command status, but **does** update `reportedState` (reconciling device truth) and logs `LATE_ACK`.
3. Command status transitions follow API_CONTRACT §5 and are enforced in rules (`newData.status` compared with `data.status`).
4. `accessEvents` are immutable once written; duplicates collapse by key `eventId` (`!data.exists()`).
5. `faceUsers.status` ACTIVE/INACTIVE/ENROLLMENT_FAILED/removal are set only on gateway confirmation.
6. Every timestamp ≤ now + 5 min (clock-skew guard) else rejected or flagged.
7. Foreign keys (`deviceId`, `nodeId`, `faceUserId`) must exist at write time (checked by Functions; rules where cheap).

## 6. Access control summary (rules sketch in SECURITY_SPEC §5)

Claims `{homeId, role}` for users; `{homeId, gatewayId}` for the gateway. Reads are granted per path by role as stated in each entity; writes follow "Write" lines. Everything else denied. Forbidden biometric keys rejected globally.

## 7. Indexing strategy

`.indexOn`: `commands`: `["deviceId","status","issuedAt"]`; `accessEvents`: `["ts","faceUserId"]`; `systemEvents`: `["ts","level"]`; `auditLogs`: `["ts","actorUid"]`; `notifications/{uid}`: `["createdAt","read"]`; `faceRequests`: `["status","createdAt"]`. History is time-bucketed by key to avoid queries over unbounded lists. Full-text search is client-side over the loaded page (RTDB limitation, noted in ADR-001).

## 8. Realtime synchronization and listener budget

Website attaches listeners per page: Overview (`sensors`, `devices`, `system`, last 10 `accessEvents`), Devices (`devices`), Environment (`sensors` + queried history), Security (`devices/door-01`, last 50 `accessEvents`, `system/faceService`), Faces (`faceUsers`, active `faceRequests`), Notifications (own path). Never a listener on `/homes/{id}` or `/`. Listeners are detached on unmount. Connection state via `.info/connected`.

## 9. Migration strategy

Additive fields: allowed without version bump (consumers ignore unknown fields only inside `ignoredExtras` – otherwise rules reject unknown keys, so rules and clients ship together). Breaking change: bump `schemaVersion`, ship a migration Function (idempotent, resumable), keep readers tolerant of N−1 for one release, update `contracts/` and fixtures, record ADR and obtain user approval. Rollback: keep N−1 data until verification.
