# MQTT PROTOCOL (local bus)

Status: DRAFT V0.1.1-dev, PENDING USER APPROVAL. Broker: Eclipse Mosquitto on the Raspberry Pi (ADR-007), **LAN-only**. Clients: ESP32-C3 node(s), Python gateway modules (Cloud Bridge, Access Controller, Face Adapter). Website never speaks MQTT. Mapping to API/DB: [API_CONTRACT](API_CONTRACT.md) §10.

Hardware not yet specified (door actuator/feedback, ADR-005/006) → door topics are marked **BLOCKED** (reserved names; payloads not frozen).

## 1. Conventions

- Topic root: `sh/v1/{homeId}/…` ("v1" = protocol major version). Lowercase, `[a-z0-9-]` identifiers equal to DB ids.
- MQTT 3.1.1 baseline (ADR TBD: MQTT 5 message-expiry is not assumed; expiry is application-level).
- Payload: UTF-8 JSON object ≤ 512 bytes, always containing `"schemaVersion": 1`. Unknown fields are ignored by nodes but rejected by the gateway validator (contracts/).
- Timestamps `ts` are epoch ms **claimed by the sender** and informational only (§12); nodes without valid time omit `ts` and send `uptimeMs`.
- Identifiers: `commandId` ULID (same as DB).
- Session policy: Gateway uses a fixed client ID (`cleanSession=false`) to receive node telemetry/acks; **ESP32 nodes MUST connect with `cleanSession=true`** so Mosquitto never buffers and replays stale `cmd` packets across a node disconnect/reconnect (preventing relative TTL extension during offline buffering; matches `ADR-017` fail-fast). Nodes re-subscribe to `cmd` and publish birth `status` + retained `state` on every connect.

## 2. Topics, publishers and subscribers

| Message group                    | Topic                                     | Publisher                  | Subscriber                                 | QoS | Retain           |
| -------------------------------- | ----------------------------------------- | -------------------------- | ------------------------------------------ | --- | ---------------- |
| ESP32 telemetry                  | `sh/v1/{h}/node/{nodeId}/telemetry`       | ESP32                      | Cloud Bridge                               | 0   | no               |
| Motion sensor events             | `sh/v1/{h}/node/{nodeId}/motion`          | ESP32                      | Cloud Bridge, Access Controller (optional) | 1   | no               |
| Device commands                  | `sh/v1/{h}/node/{nodeId}/cmd`             | Cloud Bridge               | ESP32                                      | 1   | **never**        |
| Command acknowledgements         | `sh/v1/{h}/node/{nodeId}/ack`             | ESP32                      | Cloud Bridge                               | 1   | no               |
| Device state (reported)          | `sh/v1/{h}/node/{nodeId}/state`           | ESP32                      | Cloud Bridge                               | 1   | yes              |
| ESP32 status (birth/LWT)         | `sh/v1/{h}/node/{nodeId}/status`          | ESP32 / broker (LWT)       | Cloud Bridge                               | 1   | yes              |
| ESP32 heartbeat                  | `sh/v1/{h}/node/{nodeId}/heartbeat`       | ESP32                      | Cloud Bridge                               | 0   | no               |
| Raspberry Pi status              | `sh/v1/{h}/gw/{gatewayId}/status`         | Gateway / broker (LWT)     | Cloud Bridge (self-monitor), local tools   | 1   | yes              |
| Security events                  | `sh/v1/{h}/gw/{gatewayId}/security/event` | Access Controller          | Cloud Bridge                               | 1   | no               |
| Facial user management commands  | `sh/v1/{h}/gw/{gatewayId}/face/cmd`       | Cloud Bridge               | Face Adapter                               | 1   | no               |
| Security acknowledgements (face) | `sh/v1/{h}/gw/{gatewayId}/face/ack`       | Face Adapter               | Cloud Bridge                               | 1   | no               |
| Face enrollment progress         | `sh/v1/{h}/gw/{gatewayId}/face/progress`  | Face Adapter               | Cloud Bridge                               | 0   | no               |
| Door status                      | `sh/v1/{h}/door/{doorNodeId}/status`      | door node (TBD)            | Access Controller, Cloud Bridge            | 1   | yes (state only) |
| Door actuation (BLOCKED)         | `sh/v1/{h}/door/{doorNodeId}/actuate`     | Access Controller **only** | door node                                  | 1   | **never**        |
| Door acknowledgement (BLOCKED)   | `sh/v1/{h}/door/{doorNodeId}/ack`         | door node                  | Access Controller                          | 1   | no               |

`face/*` and `security/*` topics are published only on the **loopback listener** (§10); no ESP32 can subscribe to them.

## 3. Payloads

**telemetry** (ESP32 → gateway)

```json
{
  "schemaVersion": 1,
  "seq": 18273,
  "uptimeMs": 5421000,
  "temperatureC": 27.4,
  "humidityPct": 61.2,
  "quality": "VALID"
}
```

`quality` `INVALID` (read error/out-of-range) → temperature/humidity may be omitted. Gateway re-validates ranges (−40..80 °C, 0..100 %).

**motion**

```json
{ "schemaVersion": 1, "seq": 902, "uptimeMs": 5421500, "state": "MOTION" }
```

`state` ∈ `MOTION`, `CLEAR`; node debounces.

**cmd** (gateway → ESP32)

```json
{
  "schemaVersion": 1,
  "commandId": "01JABCDEFGHJKMNPQRSTVWXYZ0",
  "deviceId": "lamp-01",
  "action": "SET_POWER",
  "params": { "power": "ON" },
  "expiresAt": 1765600000000,
  "ttlMs": 14600,
  "seq": 311
}
```

`expiresAt` is the absolute UTC deadline (epoch ms); `ttlMs` is the remaining validity at publish time (`expiresAt − gwNow`). See §5 for expiry enforcement.

**ack** (ESP32 → gateway)

```json
{
  "schemaVersion": 1,
  "commandId": "01JABCDEFGHJKMNPQRSTVWXYZ0",
  "deviceId": "lamp-01",
  "result": "OK",
  "errorCode": null,
  "state": { "power": "ON" },
  "seq": 912,
  "uptimeMs": 5422000
}
```

`result` ∈ `OK`, `REJECTED`, `FAILED`, `DUPLICATE`. `errorCode` (when not OK) ∈ `DEVICE_BUSY`, `INVALID_PARAMS`, `HW_FAULT`, `UNSUPPORTED`, `EXPIRED_AT_NODE`.

**state** (retained)

```json
{
  "schemaVersion": 1,
  "seq": 913,
  "uptimeMs": 5422100,
  "devices": { "lamp-01": { "power": "ON" }, "fan-01": { "power": "OFF" } },
  "lastCommandId": "01JABCDEFGHJKMNPQRSTVWXYZ0"
}
```

**node status** (retained; birth and LWT)

```json
{ "schemaVersion": 1, "online": true, "fwVersion": "0.0.0-tbd", "rssiDbm": -61 }
```

LWT payload: `{ "schemaVersion": 1, "online": false }`.

**heartbeat**

```json
{ "schemaVersion": 1, "seq": 4411, "uptimeMs": 5430000, "rssiDbm": -60 }
```

**gateway status** (retained; LWT `online:false`)

```json
{ "schemaVersion": 1, "online": true, "version": "0.1.0", "faceService": "RUNNING" }
```

**security/event** (Access Controller → Cloud Bridge; contains face-edge `Decision` fields only)

```json
{
  "schemaVersion": 1,
  "eventId": "3f2b8a52-7f2e-4a56-9d0f-1b8d3c4a5e61",
  "ts": 1765600100000,
  "decision": {
    "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
    "result": "accepted",
    "reason": "ok",
    "score": 0.71,
    "margin": 0.18,
    "latencyMs": 640,
    "modelVersion": "tbd-untrained"
  },
  "authorization": { "result": "GRANTED", "reason": "OK" },
  "actuator": { "result": "UNAVAILABLE" },
  "doorState": { "lock": "UNKNOWN", "position": "UNKNOWN" }
}
```

Fixture only. Unknown person: `faceUserId` omitted. Other security event types (`type` field): `COOLDOWN_STARTED` (consecutive rejects, from FaceService), `FACESERVICE_DOWN`, `FAIL_CLOSED_ENGAGED`. **No frames, crops or embeddings are ever present.**

## 4. QoS and retain policy

- Commands/acks/security events: QoS 1 (at-least-once) → duplicates are possible and handled (§8).
- Telemetry/heartbeat: QoS 0 (loss tolerated; freshness via `lastSeen`).
- Retained: node `state`, node/gateway `status`, door `status` only (state, never commands).
- **Retain is forbidden** on `cmd` and `door/actuate`; the broker config and tests assert that no retained message exists on these topics.

## 5. Message expiration & transport vs execution acknowledgement

- **Why relative `ttlMs` alone is unsafe:** If a message is buffered in a broker queue or delayed in transit, checking only `now − receivedAt > ttlMs` would reset the clock on receipt and accidentally extend validity.
- **Dual expiry defense:**
  1. ESP32 connects with `cleanSession=true` so commands are never queued by Mosquitto while the node is offline.
  2. When NTP-synced (`timeSynced=true`, `SYS-NFR-011`), the ESP32 enforces absolute `nowEpochMs > cmd.expiresAt` first; `ttlMs` acts as a secondary local processing bound (`now − receivedAt > ttlMs`). If expired, the node discards the command without actuating and replies `ack` `FAILED/EXPIRED_AT_NODE`.
  3. Gateway never publishes a command whose cloud `expiresAt` has passed (marks `EXPIRED`).
- **Transport vs execution ack:** MQTT QoS 1 `PUBACK` confirms only broker receipt (gateway marks `SENT`). Only an application-level `node/{id}/ack` confirms controller execution (`SUCCESS` or `FAILED`).

## 6. Facial user management messages (loopback only, no biometric data)

**face/cmd** (Cloud Bridge → Face Adapter)

```json
{
  "schemaVersion": 1,
  "requestId": "01JABCDEFGHJKMNPQRSTVWXY11",
  "type": "ENROLL",
  "faceUserId": "fu_01JABCDEFGHJKMNPQRSTVWXY00",
  "expiresInMs": 300000
}
```

`type` ∈ `ENROLL`, `SET_ACTIVE` (adds `"active": true|false`), `DELETE`.

**face/progress** _(OPTIONAL — emitted ONLY if `FaceService` exposes a progress callback under `DEP-FE-02`; MUST NOT be fabricated by gateway or UI)_

```json
{
  "schemaVersion": 1,
  "requestId": "01JABCDEFGHJKMNPQRSTVWXY11",
  "status": "IN_PROGRESS",
  "step": "TURN_LEFT",
  "collected": 2,
  "target": 5
}
```

Without `DEP-FE-02`, the Face Adapter emits only `IN_PROGRESS` on start and `COMPLETED`/`FAILED` on `face/ack`.

**face/ack**

```json
{
  "schemaVersion": 1,
  "requestId": "01JABCDEFGHJKMNPQRSTVWXY11",
  "status": "COMPLETED",
  "failureReason": null,
  "sampleCount": 5,
  "modelVersion": "tbd-untrained"
}
```

`status` ∈ `IN_PROGRESS`, `AWAITING_SUBJECT`, `COMPLETED`, `FAILED`. For `DELETE`, `COMPLETED` is sent only after the Face Adapter has verified the user is absent in FaceService's store. Mapping to cloud: [API_CONTRACT](API_CONTRACT.md) §10.

## 7. Last Will, status and heartbeat

- Node connects with LWT on `…/status` `{online:false}` retained, QoS 1; on connect publishes birth `{online:true}`.
- Keepalive 30 s. Node heartbeat every 10 s (PROPOSED); gateway marks node OFFLINE if no message of any kind for 3 × heartbeat (30 s) **or** LWT received.
- Gateway publishes its own retained status with LWT; the cloud learns gateway presence from the Cloud Bridge's 15 s heartbeat to `/system/gateway`, plus a Function sweeper marking OFFLINE after 3 missed heartbeats (45 s) (PROPOSED).

## 8. Acknowledgement, duplicates and ordering

- Node keeps a ring buffer of the last 32 `commandId` with their results (RAM). A repeated `commandId` is **not executed again**; node replies `ack` `result=DUPLICATE` with the stored outcome and state.
- Gateway keeps a persisted processed-command set (SQLite, 24 h) keyed by `commandId`; duplicate cloud deliveries or restarts do not republish an already SENT command, except one deliberate retry at 50 % of `ackDeadline` using the **same** `commandId`.
- Ordering: `seq` increases per node for `cmd`; the node ignores a `cmd` whose `seq` is lower than the last executed one (stale) and acks `REJECTED`. Concurrent commands for the same device: latest-wins (see API §7).
- Idempotent actions: `SET_POWER` sets an absolute state; no toggle action exists.
- Replay of an old `commandId` after node reboot: ring buffer lost → TTL check (`ttlMs`) plus gateway never re-sends terminal commands.

## 9. Reconnection and offline buffering

- Node: reconnect with exponential backoff (1 s → 30 s cap); on connect republish birth, `state`; telemetry resumes (no backlog buffering for telemetry in MVP, PROPOSED).
- Gateway ↔ broker: reconnect, resubscribe (persistent session), request `state` snapshots from retained messages.
- Gateway ↔ cloud: events (`accessEvents`, `systemEvents`, command status) are appended to a local durable queue (SQLite, bounded 10,000 entries PROPOSED, oldest telemetry dropped first, security events never dropped before telemetry) and flushed in order on reconnect; writes are idempotent by id (`eventId`, `commandId`).
- During cloud outage local control (MQTT) and local recognition continue (SYS-FR-016). Cloud commands cannot arrive; on reconnect pending commands that exceeded `expiresAt` are marked EXPIRED, others are processed.
- Broker failure: nodes keep local safe state (outputs hold last state; ADR-018 defines boot state), gateway reports `mqttBrokerUp=false`, Website shows DEVICE/gateway degraded.

## 10. Broker authentication and topic authorization

- `allow_anonymous false`; one credential per client: `gw`, `node-<id>`, `door-<id>`.
- Listeners: `127.0.0.1:1883` (gateway modules, internal topics `gw/#`); LAN `8883` TLS (preferred) or LAN-only `1883` with ACL if TLS is not feasible on the node (ADR/ISSUE TBD). No bridge, no WebSocket listener, no port forwarding.
- ACL (per client):
  - `node-<id>`: publish `sh/v1/+/node/<id>/{telemetry,motion,ack,state,status,heartbeat}`; subscribe `sh/v1/+/node/<id>/cmd`.
  - `door-<id>`: publish `door/<id>/{status,ack}`; subscribe `door/<id>/actuate`.
  - `gw`: readwrite `sh/v1/#`.
- Limits: `max_packet_size 4096`, bounded `max_connections`, `message_size_limit`.
- Verification: anonymous connect refused; node cannot publish to another node's topics or subscribe to `gw/#`; external scan shows port closed (TC-037, TC-038).

## 11. Door messages (BLOCKED – hardware TBD)

- `door/{id}/status` (retained state): `{ "schemaVersion": 1, "lock": "LOCKED", "position": "CLOSED", "source": "FEEDBACK_SENSOR" }`; if no feedback hardware exists the node does not exist and the Access Controller reports `UNKNOWN`.
- `door/{id}/actuate` is published only by the Access Controller as a consequence of a **local** authorization decision, carries `grantId`, `holdMs` (hardware-limited max) and a relative `ttlMs ≤ 3000`, is never retained, and has **no mapping from any cloud operation**. The gateway rejects any `cmd` for `deviceId` of type `DOOR_LOCK` coming from the cloud.
- Payload schema is frozen only after ADR-005/006 are approved.

## 12. Time handling

The gateway stamps `measuredAt`/`lastSeen` with its own receive time. Node `ts` is advisory; skew > 5 s versus gateway raises `systemEvents` code `NODE_CLOCK_SKEW` (SYS-NFR-011). The gateway syncs via NTP; its unsynchronized state is reported in `/system/gateway`.
