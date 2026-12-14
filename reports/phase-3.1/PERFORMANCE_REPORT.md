# PHASE 3.1 LOCAL EMULATOR PERFORMANCE REPORT (`V0.4.1-dev`)

**Date:** 2026-12-14  
**Raw Evidence:**
- Previous 10-sample baseline (preserved): `reports/phase-3/evidence/latency-metrics.json`
- Expanded 100-sample 6-stage benchmark: `reports/phase-3.1/evidence/benchmark-100.json`

---

## 1. Benchmark Environment & Methodology

- **Host Machine:** Windows 11 (`win32 10.0.26300`), CPU `AMD Ryzen 5 5500U`
- **Runtime / Tools:** Node `v24.21.0`, Temurin OpenJDK `21.0.13.1 LTS`, `firebase-tools@15.37.0`
- **Workload:** 5 warm-up commands (excluded) + **100 measured commands** alternating `lamp-01` / `fan-01` (`ON`/`OFF`) against Firebase Local Emulator Suite (`demo-smart-home-iot`) + `MockIotGateway (ackDelayMs = 5 ms)` + independent authenticated `MEMBER` RTDB `onValue` observer.
- **Clock Policy:** Single-host synchronized local process clock (`Date.now()`) to avoid cross-machine skew.
- **Quantile Method:** Nearest-rank (`sorted[ceil(N * p) - 1]`).
- **Reliability:** `100/100` succeeded, **`0` errors**, **`0` timeouts**.

---

## 2. Comparison: Previous (10 Samples) vs. Expanded (100 Samples)

| Benchmark | Samples | Min | Mean | Median | p95 | Max | Errors / Timeouts |
|---|---|---|---|---|---|---|---|
| Phase 3 Baseline (`ackDelayMs=30`) | 10 | 108 ms | 120.00 ms | 121 ms | **142 ms** | 142 ms | 0 / 0 |
| **Phase 3.1 Expanded (`ackDelayMs=5`)** | **100** | **45 ms** | **71.00 ms** | **66 ms** | **107 ms** | **137 ms** | **0 / 0** |

---

## 3. 6-Stage Latency Breakdown (100 Measured Samples)

| Stage | Definition | Min (ms) | Mean (ms) | Median (ms) | p95 (ms) | Max (ms) |
|---|---|---:|---:|---:|---:|---:|
| 1. Command Request Latency | `sendDeviceCommand` call to Callable acceptance | 34 | 57.11 | 53 | **86** | 122 |
| 2. Dispatch Latency | `sentAt - issuedAt` (command accepted -> Gateway dispatch) | 10 | 17.21 | 16 | **25** | 35 |
| 3. Execution ACK Latency | `ackedAt - sentAt` (dispatch -> simulated execution ACK) | 0 | 8.62 | 11 | **18** | 50 |
| 4. Backend Reconciliation Latency | ACK reception -> committed `reportedState.reportedAt` | 0 | 5.59 | 0 | **17** | 23 |
| 5. Observer Sync Latency | `reportedState` commit -> independent `MEMBER` `onValue` receipt | 5 | 12.08 | 12 | **18** | 23 |
| 6. **End-to-End Simulated Command Latency** | User request start -> independent observer confirmed state | **45** | **71.00** | **66** | **107** | **137** |

---

## 4. ADR-016 Assessment & Limitations

- **ADR-016 Target (`p95 ≤ 3000 ms`):** **PASS under Local Emulator conditions** (`107 ms` vs `3000 ms`).
- **Explicit Limitation:** These measurements reflect localhost Firebase Emulator + `MockIotGateway` synthetic latency only. They do **NOT** measure real Wi-Fi, Mosquitto LAN MQTT, or ESP32-C3 hardware round-trip latency (scheduled for Phase 4.6 HIL measurement).
