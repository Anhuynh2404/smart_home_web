# PHASE 4 IMPLEMENTATION PLAN — ESP32-C3 & MQTT INTEGRATION (`V0.5-dev`)

**Status:** `PLANNING ONLY — NOT AUTHORIZED FOR IMPLEMENTATION YET`  
**Prerequisite:** Explicit user approval of **Gate 3 (`V0.4.1-dev`)** + approval of Phase 4 ADRs (`ADR-007`, `ADR-008`, `ADR-009`, `ADR-010`, `ADR-018`) + physical hardware inventory confirmation.  
**Scope:** Real ESP32-C3 + LAN Mosquitto MQTT Broker + Python IoT Gateway connected to Firebase Local Emulator Suite (or approved Dev Cloud). **Facial recognition integration (`face-edge`) remains DEFERRED to Phase 5. Remote door unlock remains PROHIBITED (`SYS-FR-017`, `SEC-007`).**

---

## 1. Entry Criteria

1. Gate 3 (`V0.4.1-dev`) explicitly approved by the user.
2. User approves `ADR-007`, `ADR-008`, `ADR-009`, `ADR-010`, and `ADR-018` (see `reports/phase-3.1/ADR_REVIEW.md`).
3. Physical hardware checklist completed and verified on workbench (ESP32-C3 board, DHT22, HC-SR501, SSD1306, 12V DC lamp & fan MOSFET drivers, 12V PSU, Raspberry Pi 3B with stable 5V ≥ 2.5A PSU).
4. Confirmed ESP32-C3 GPIO pinout & firmware repository ownership (`AGENTS.md` §3).

---

## 2. Internal Milestones

### Phase 4.1 — Hardware & Firmware Inventory
- Verify physical presence and electrical wiring of:
  - Seeed Studio XIAO ESP32-C3
  - DHT22 (temperature/humidity) + pull-up resistor
  - HC-SR501 PIR motion sensor
  - SSD1306 OLED display (local status only — `ISSUE-10`)
  - 12V DC Lamp & 12V DC Fan with MOSFET low-side drivers, flyback diode on fan, gate pull-down resistors (ensuring safe OFF state on MCU reset/boot — `ADR-018`)
  - Dedicated 12V load power supply + common GND + Pi 3B 5V ≥ 2.5A PSU (clearing `throttled=0x50005` noted in `ISSUE-03`)
- Document verified GPIO pin map and firmware build toolchain (Arduino/PlatformIO/ESP-IDF).
- *Note:* Prior Phase 3 simulation results do **not** prove physical hardware readiness.

### Phase 4.2 — Local MQTT Broker Foundation (`ADR-007`)
- Deploy Eclipse Mosquitto on Raspberry Pi 3B bound strictly to LAN interface (never exposed to public Internet — `SYS-NFR-006`).
- Configure per-client username/password authentication (`mosquitto_passwd`), unique client IDs (`node-esp32c3-01`, `gw-pi3b-01`), and strict topic ACL file matching `docs/MQTT_PROTOCOL.md`.
- Protocol: MQTT 3.1.1 / 5.0; QoS 1 for commands/ACKs, QoS 0/1 for telemetry; **non-retained** device command topics; retained LWT (`status=OFFLINE`) and device state topics.
- Verify LAN-only port scan (`1883`/`8883` unreachable from WAN).

### Phase 4.3 — ESP32-C3 Firmware Integration (`ADR-018`)
- Safe boot sequence: force Lamp & Fan MOSFET GPIOs `LOW` (`OFF`) before Wi-Fi/MQTT connect; publish retained `reportedState` once connected.
- Sensor sampling & publishing: DHT22 (interval ≥ 2s, default 10s; range check `-40..80 °C`, `0..100 %RH`, publish `quality: INVALID` on checksum/NaN failure) and HC-SR501 PIR edge events.
- Command handling: validate JSON schema, enforce `commandId` deduplication ring buffer, reject expired commands (`now > expiresAt` via NTP or bounded gateway-stamped TTL), actuate Lamp/Fan GPIO, and publish execution ACK (`ackCommandId`, `desiredVersion`, `feedbackMode: OPEN_LOOP`).
- Door lock actuator: **NOT wired / NOT subscribed** in Phase 4.

### Phase 4.4 — Python IoT Gateway (`ADR-009`, `ADR-010`)
- Single non-root `systemd` Python service (`Cloud Bridge` module; `Face Adapter` stubbed until Phase 5).
- Outbound-only connection to Firebase Backend using restricted Gateway identity (`ADR-010` Option B: custom token via provisioning flow, NOT full Admin SDK key on Pi).
- Subscribe to `/homes/{homeId}/commands` (`PENDING`) → check `expiresAt` → publish non-retained MQTT command → await ESP32 execution ACK → reconcile `/devices/{id}/reportedState` & `/commands/{id}` (preserving monotonic `ackVersion` guard against `OUT_OF_ORDER_ACK` and `LATE_ACK`).
- Bounded local SQLite/ring event buffer when WAN drops; never replay expired commands on reconnect (`ADR-017`).

### Phase 4.5 — Hardware-in-the-Loop (HIL) Verification
- Measure real DHT22 & HC-SR501 readings; verify `INVALID` handling on disconnected sensor.
- Measure Lamp/Fan GPIO & physical 12V load switching (`ON`/`OFF`) and verify safe `OFF` on ESP32 power-cycle.
- Verify MQTT LWT (`OFFLINE` detection on power unplug), Wi-Fi/broker reconnect, command timeout, and expired command rejection on node.
- Measure Pi 3B combined RAM/CPU/temperature + `vcgencmd get_throttled` (`0x0` required) running Mosquitto + Python Gateway (`ADR-008`).

### Phase 4.6 — Website-to-Hardware End-to-End System Test
- Execute full chain: `Website → Firebase Backend → Python Gateway → LAN Mosquitto → ESP32-C3 → Physical 12V Lamp/Fan → Execution ACK → Website UI`.
- Measure real end-to-end latency (`min`, `mean`, `median`, `p95`, `max`) and compare against `ADR-016` (`p95 ≤ 3 s`).

---

## 3. Acceptance Criteria & Required Physical Evidence

| ID | Criterion | Required Evidence |
|---|---|---|
| `G4-AC-001` | Hardware inventory, GPIO pinout & electrical safety verified | Pinout table + workbench photo |
| `G4-AC-002` | Mosquitto LAN-only, ACLs & client auth enforced | `mosquitto.conf`, ACL file, unauthorized publish test log, WAN port scan |
| `G4-AC-003` | ESP32-C3 boots `OFF` (`ADR-018`) and publishes valid/invalid sensor telemetry | Serial log + MQTT capture + RTDB screenshot |
| `G4-AC-004` | Python Gateway uses restricted identity (`ADR-010`) and reconciles ACKs | Auth token claim log + Gateway log |
| `G4-AC-005` | Website-to-ESP32 Lamp/Fan ON/OFF round-trip passes with real latency log | Measured latency JSON (`p95` reported honestly) + video/photo evidence |
| `G4-AC-006` | Offline/LWT, duplicate, expired & power-cycle tests pass without unintended actuation | HIL test log |
| `G4-AC-007` | Pi 3B resource budget measured (`ADR-008`) with zero throttling | `vcgencmd get_throttled` + RSS/CPU log |

---

## 4. Key Risks & Dependencies

- **Hardware availability & PSU stability (`ISSUE-03`):** Pi 3B previously logged `throttled=0x50005`; stable 5V ≥ 2.5A PSU is mandatory before HIL soak tests.
- **Clock skew (`SYS-NFR-011`):** ESP32-C3 requires NTP sync on boot; gateway stamps authoritative receive timestamps and flags skew > 5 s.
- **Door actuator (`ISSUE-02`, `ADR-005/006`) & `face-edge` (`ISSUE-04`):** Explicitly deferred to Phase 5; do not block Phase 4.
