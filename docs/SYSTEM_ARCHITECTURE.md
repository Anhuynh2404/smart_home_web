# SYSTEM ARCHITECTURE

Status: DRAFT V0.1.1-dev, PENDING USER APPROVAL. Scope: Website + shared backend + integration boundaries. Android is DEFERRED (§4.5). Evidence labels as in MASTER_SPEC (CONFIRMED / PROPOSED / TBD / BLOCKED). Mermaid diagrams have been syntax-checked only by a script heuristic; rendering is reported in the verification report.

## 1. System context

```mermaid
flowchart LR
  user[Household user / ADMIN] -->|HTTPS| web[Website - Firebase Hosting]
  web -->|Auth, RTDB, callable| fb[(Firebase: Auth, RTDB, Functions, Rules, App Check)]
  gw[Python Gateway on Raspberry Pi] -->|outbound HTTPS/WSS only| fb
  gw <-->|MQTT LAN| esp[XIAO ESP32-C3 node: DHT22, PIR, OLED, lamp, fan via MOSFET]
  gw <-->|in-process API| fs[FaceService + encrypted local store]
  cam[USB camera] --> fs
  gw -.->|TBD hardware| door[Door lock actuator and feedback]
  android[Android app - DEFERRED] -.-> fb
```

## 2. Logical architecture (7 layers)

| #   | Layer         | Contents                                                                                  | Boundary rule                     |
| --- | ------------- | ----------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | Presentation  | React pages, shadcn/ui, charts                                                            | Talks only to Application layer   |
| 2   | Application   | Hooks/use-cases, view-models, i18n, route guards                                          | No Firebase imports               |
| 3   | Domain        | Types from `contracts/`, command state machine, `isStale`, `deriveSyncState`, permissions | Pure TS, no I/O                   |
| 4   | Data access   | `DataProvider` interface; `MockDataProvider`, `FirebaseDataProvider`                      | Only place importing Firebase SDK |
| 5   | Cloud backend | Firebase Auth, RTDB + Rules, Cloud Functions, App Check, Hosting                          | Authoritative authorization       |
| 6   | IoT gateway   | Mosquitto, Cloud Bridge, Access Controller, Face Adapter                                  | Outbound-only to cloud            |
| 7   | Hardware      | ESP32-C3 node, sensors, MOSFET loads, Pi, camera, door hardware (TBD)                     | No internet-facing services       |

## 3. Physical deployment and network

```mermaid
flowchart TB
  subgraph Internet
    host[Firebase Hosting + Functions + RTDB]
    browser[Browser]
  end
  subgraph Home LAN - no inbound from Internet
    pi[Raspberry Pi 3B: Mosquitto, Gateway, FaceService]
    esp[ESP32-C3 node]
  end
  browser --> host
  pi -->|443 outbound| host
  esp <-->|MQTT 8883/1883 LAN| pi
```

- Mosquitto: loopback listener for gateway modules, LAN listener for nodes; never forwarded (SYS-NFR-006, SEC-008).
- Environments: `dev` (emulators / dev project), `prod` (separate project) – ADR-019. No cloud deployment in Phase 0.
- Time: NTP on Pi and ESP32 (SYS-NFR-011).

## 4. Components and responsibilities

### 4.1 Website (React SPA)

Renders state, validates input for UX, calls `DataProvider`. Holds no authority. Layers per §2. Mock provider only in dev builds. Route-level code splitting; per-page RTDB listeners (DB §8).

### 4.2 ESP32-C3 integration (CONFIRMED hardware, PROPOSED firmware responsibilities)

| Function                                                               | Responsibility                                                                                                      |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| DHT22                                                                  | Sample every `telemetryIntervalS` (≥ 2 s), validate range, publish telemetry with quality                           |
| HC-SR501 PIR                                                           | Debounced MOTION/CLEAR events                                                                                       |
| Lamp/fan                                                               | Drive MOSFET channels per `cmd`; boot state OFF (ADR-018); read-back if wiring allows else "open-loop" (documented) |
| SSD1306 OLED                                                           | Local display only; not cloud-managed                                                                               |
| MQTT client                                                            | Auth, LWT, heartbeat, dedupe ring buffer (32), TTL check, seq check                                                 |
| Firmware is **not** part of this phase; its contract is MQTT_PROTOCOL. |

### 4.3 Raspberry Pi integration (all PROPOSED, ADR-009)

Python gateway service (systemd, non-root) with modules:

- **MQTT Gateway / Cloud Bridge:** bridges MQTT ⇄ Firebase (GWOP-001…010), validates schemas, enforces denylist filter, durable event queue, command expiry/dedupe, presence tracking.
- **Access Controller:** consumes FaceService `Decision`, produces the **authorization decision**, issues the **actuator command** (local only, BLOCKED until hardware), tracks actuator ack and door state, emits `security/event`. Fail-closed.
- **Face Adapter:** only module importing FaceService; executes enroll/set-active/delete; reports progress/result; never sends images/embeddings anywhere.
- **FaceService (external, unchanged):** `enroll(user_id)`, `delete_user(user_id)`, `set_user_active(user_id, active)`, `recognize_stream(camera) → Iterator[Decision]`. It does not control the lock and does not use the network (face-edge SPEC). `Decision = { event_id, timestamp, user_id|None, score, margin, result: accepted|rejected, reason: ok|below_threshold|low_margin|inactive|expired|low_quality|cooldown, latency_ms }`. The module is currently NOT implemented in face-edge (MASTER_SPEC W-04); until then a clearly labelled stub implements this interface.

### 4.4 Backend (Firebase)

Auth (identity), RTDB + Rules (state, second authorization layer), Functions (first authorization layer, command creation, face/user/automation/settings operations, sweepers, audit, notifications, aggregation, pruning), App Check, Hosting (SPA + CSP headers). Emulator Suite for tests (JDK needed – BLOCKED today).

### 4.5 Android (DEFERRED)

No implementation, no spec work in this phase. Existing [ANDROID_SPEC.md](ANDROID_SPEC.md) is preserved and marked DEFERRED. Backend operations (API_CONTRACT) are client-agnostic so a future Android client reuses them.

## 5. Flows

### 5.1 Command execution (lamp/fan)

```mermaid
sequenceDiagram
  participant UI as Website
  participant FN as Cloud Function SendDeviceCommand
  participant DB as RTDB
  participant GW as Cloud Bridge
  participant MQ as Mosquitto
  participant N as ESP32 node
  UI->>FN: OP-CMD-001 (clientRequestId, deviceId, SET_POWER)
  FN->>FN: auth, role, validate, node ONLINE, idempotency
  FN->>DB: commands/{id}=PENDING; desiredState v+1; pendingCommandId
  FN-->>UI: accepted (PENDING) - NOT executed
  DB-->>GW: child_added (outbound stream)
  GW->>GW: expired? duplicate? validate
  GW->>MQ: node/{id}/cmd QoS1 (relative ttlMs)
  GW->>DB: status=SENT
  MQ->>N: cmd
  N->>N: dedupe, TTL, drive MOSFET, read back
  N->>MQ: ack OK + state
  MQ->>GW: ack
  GW->>DB: status=SUCCESS, reportedState, clear pending
  DB-->>UI: realtime update (UI shows SUCCESS only now)
  Note over GW,DB: no ack by ackDeadline -> TIMEOUT (physical result unknown)
```

Four notions stay separate: _API acceptance_ (PENDING), _delivery attempt_ (SENT), _node acknowledgement_ (SUCCESS/FAILED), _observed state_ (`reportedState`, plus future read-back).

### 5.2 Authentication

```mermaid
sequenceDiagram
  participant U as User
  participant W as Website
  participant A as Firebase Auth
  participant F as Function GetMySession
  U->>W: email, password
  W->>A: signInWithEmailAndPassword (+App Check)
  A-->>W: ID token (claims homeId, role)
  W->>F: OP-AUTH-001
  F->>F: read members/{uid}: status ACTIVE?
  F-->>W: role, locale, theme (or MEMBER_DISABLED)
  W->>W: route guards (cosmetic); attach scoped RTDB listeners
  Note over W,F: disable/role change => tokens revoked; backend rejects immediately
```

### 5.3 Telemetry

ESP32 → `telemetry` → Cloud Bridge validates (schema, range) → `sensors/*/reading` (latest) + 1 point/min to `telemetryHistory/raw`; hourly aggregation by Function; INVALID readings: reading stored with `quality=INVALID`, not historised.

## 6. Presence, notifications

Node: LWT + heartbeat; gateway: heartbeat 15 s to `/system`, sweeper marks OFFLINE at 3 missed. Function triggers create notifications (DB §2.12) for: node/gateway offline, command FAILED/TIMEOUT for the issuer, unknown-person bursts, FaceService errors, face request results. Recipients per role (SECURITY_SPEC §4). No push (ADR-020).

## 7. Recognition, authorization, actuation and door state

```mermaid
flowchart LR
  cam[Camera frame] --> fs[FaceService: recognition decision]
  fs -->|Decision| ac[Access Controller: authorization decision]
  ac -->|local actuate, BLOCKED hw| door[Door actuator]
  door -->|ack| ac
  sensor[Lock/position feedback, TBD] -->|door status| ac
  ac -->|security/event with 4 facts| cb[Cloud Bridge]
  cb --> db[(accessEvents)]
```

| Fact                         | Produced by                   | Meaning                                                                                                                      | Field                             |
| ---------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1. Recognition decision      | FaceService                   | "This frame matches user X / is rejected, with reason" – a statistical claim                                                 | `accessEvents.recognition`        |
| 2. Authorization decision    | Access Controller             | Policy: recognised **and** user ACTIVE **and** controller enabled **and** not fail-closed ⇒ GRANTED                          | `accessEvents.authorization`      |
| 3. Actuator execution result | Access Controller / door node | Local command/ack result (`NOT_ATTEMPTED`, `COMMANDED`, `ACKED`, `FAILED`, `TIMEOUT`, `UNAVAILABLE`) — not proof door opened | `accessEvents.actuator`           |
| 4. Physical door position    | Door position sensor (TBD)    | Observed physical position (`CLOSED`, `OPEN`, `UNKNOWN` when sensor absent)                                                  | `accessEvents.doorState.position` |
| 5. Physical lock state       | Lock state sensor (TBD)       | Observed physical lock engagement (`LOCKED`, `UNLOCKED`, `UNKNOWN` when sensor absent)                                       | `accessEvents.doorState.lock`     |

Rules: all 5 facts are independent and never merged into one success flag. With no door hardware (today): `actuator=UNAVAILABLE`, `doorState.position=UNKNOWN`, `doorState.lock=UNKNOWN`; UI never shows "door opened". Remote unlock: no component accepts cloud input for `actuate` (SYS-FR-017). Fail-closed: any Access Controller/FaceService fault ⇒ no actuation (SEC-014). Emergency egress is mechanical and outside this architecture (SEC-021).

## 8. Face management

```mermaid
sequenceDiagram
  participant A as ADMIN Website
  participant FN as Functions
  participant DB as RTDB
  participant CB as Cloud Bridge
  participant FA as Face Adapter
  participant FS as FaceService (Pi)
  A->>FN: OP-FACE-002 (name, consent)
  FN->>DB: faceUsers PENDING_ENROLLMENT; faceRequests QUEUED; audit
  DB-->>CB: new request
  CB->>FA: face/cmd ENROLL (loopback MQTT)
  FA->>FS: enroll(faceUserId) [subject faces Pi camera]
  FA-->>CB: progress / ack COMPLETED|FAILED
  CB->>DB: faceRequests status; faceUsers ACTIVE (or ENROLLMENT_FAILED)
  DB-->>A: realtime result
```

No images/embeddings cross any arrow. UI success is shown only after the gateway-written status. Activation uses `set_user_active`; deletion uses `delete_user` then verification (face-edge `delete_user` returns nothing – ISSUE-04) before DELETE COMPLETED.

Facial recognition sequence (runtime): camera → FaceService `recognize_stream` → `Decision` → Access Controller → `security/event` → Cloud Bridge (queued if offline) → `accessEvents` → Website.

## 9. Authentication, authorization, audit

Two layers: Functions (re-check member status + role, validate) and Rules (claims, path/field grants). Gateway identity per ADR-010. Audit entries from Functions only (API §9). Role matrix in SECURITY_SPEC §4.

## 10. Offline, reconnection, failure handling

| Situation                       | Behaviour                                                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Internet down                   | Local MQTT, recognition, access decisions, local automation continue; events queued; Website cannot control devices (shows banner, gateway STALE→OFFLINE) |
| Internet restored               | Gateway flushes queue (idempotent), reconciles `reportedState`, expires old commands, refreshes token                                                     |
| Mosquitto down                  | Gateway reports `mqttBrokerUp=false`; commands FAIL fast; nodes keep outputs; systemd restarts broker                                                     |
| ESP32 offline (LWT)             | `connection=OFFLINE`; commands rejected `DEVICE_OFFLINE`; stale badges                                                                                    |
| Gateway/Pi offline              | `GATEWAY_OFFLINE`; no cloud control; local node behaviour unchanged; recognition unavailable if Pi down (fail-closed)                                     |
| Firebase unavailable            | As Internet down                                                                                                                                          |
| FaceService crash               | Access Controller fail-closed; `FACESERVICE_DOWN` event; Face management disabled in UI                                                                   |
| Command in flight during outage | Becomes TIMEOUT/EXPIRED; no replay after expiry                                                                                                           |
| Duplicate delivery              | Dedupe at gateway and node (MQTT §8)                                                                                                                      |
| Clock skew                      | Flag event; use gateway time                                                                                                                              |
| Pi under-voltage/throttle       | `throttledFlags` surfaced in diagnostics (ISSUE-03)                                                                                                       |

## 11. Automation (P1)

Rule storage in RTDB; sensor→actuator rules evaluated on the gateway (offline capable, ADR-014), issuing normal commands with `source=AUTOMATION` through the same lifecycle; manual command suppresses the rule for `manualOverrideSeconds`; conflicts resolved by `priority`; no unlock actions.

## 12. Diagnostics and logs

Only measured values: gateway heartbeat payload (§4.3) and node status. `systemEvents`, `commands`, `auditLogs` feed the log pages.

## 13. Startup, shutdown, resource constraints

- **Pi boot order (systemd):** network → NTP → Mosquitto → Gateway (Cloud Bridge reconnect, queue replay) → FaceService/Face Adapter → Access Controller enabled only after FaceService health OK. Until then fail-closed.
- **Node boot:** outputs OFF, connect, birth, retained `state`; Website shows UNKNOWN until reported (ADR-018).
- **Graceful shutdown:** gateway flushes queue, publishes offline status, stops Access Controller first (no new actuation), then Face Adapter, then Bridge.
- **Resources (CONFIRMED hardware limits, PROPOSED budgets):** Pi 3B 1 GB RAM / 4 cores shared by Mosquitto, gateway and FaceService (target < 300 MB, face-edge); measurements to be taken in Phase 4–5; benchmark under-voltage flags must be resolved. SQLite queue bounded (10,000 rows). RTDB bandwidth bounded by 1 point/min history and scoped listeners.

## 14. Contracts, DataProvider and FaceServiceProvider boundary

- Single source of truth: JSON Schemas in `contracts/` (Phase 1), used by Website (zod/ajv), Functions, gateway (jsonschema) and rules fixtures. Contract tests check API ⇄ MQTT ⇄ DB mapping (API §10).
- Website switches between `MockDataProvider` and `FirebaseDataProvider`; mock data resides in `src/mocks`, is labelled "DEMO DATA", and a production build refuses the mock provider.
- **Face integration decoupling (Phase 1–2):** To allow Website development while `face-edge` is incomplete (`DEP-01`), the Data Access layer defines a **`FaceServiceProvider`** interface (listing `faceUsers`, requesting enroll/activation/deletion/cancel, subscribing to `faceRequests`, `accessEvents`, and `/system/faceService` diagnostics). In Phases 1–2, **`MockFaceServiceProvider`** supplies strictly simulated enrollment transitions (`QUEUED → IN_PROGRESS → COMPLETED/FAILED`), simulated recognition events, simulated service status (`RUNNING/STOPPED/ERROR`), clearly labeled `[SIMULATED]` diagnostics, and deterministic failure/timeout/offline scenarios. It must **never** be interpreted as a real facial recognition implementation or accuracy benchmark.
