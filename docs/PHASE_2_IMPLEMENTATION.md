# Phase 2 Implementation Summary (`V0.3-dev`)

- **Phase:** PHASE 2 — Website Development with Mock Data
- **Prior Baseline:** Phase 1 `V0.2-dev` (Technical Gate 1 `BLOCKED / INCOMPLETE`; transitioned `AUTHORIZED WITH WAIVER` on 2026-12-14)
- **Scope:** All 12 Website modules / 15 approved pages (`WEB-P01`..`WEB-P15` + 404) powered by one shared reactive `MockSimulationEngine`.

## Architecture & Cross-Module Integration
- **Shared Mock Simulation Engine (`src/data/mocks/simulationEngine.ts`):** Single reactive store subscribed via `React.useSyncExternalStore` in `AppContext.tsx`. Zero page-level duplicate mock datasets. Supports all 15 required scenarios, deterministic `reset()`, timer cleanup (`dispose()`), and bounded buffers (`MAX_BUFFER_SIZE = 200`).
- **7 Verified Cross-Module Flows:**
  - `FLOW-01` (Device Control): Dashboard / Devices → `sendDeviceCommand` → `PENDING → SENT → SUCCESS/FAILED/TIMEOUT` (reusing `commandStateMachine.ts` & `stateSync.ts`) → Device Detail history → System Logs & Audit Logs.
  - `FLOW-02` (Environmental Monitoring): `simulateSensorSample` → live DHT22/PIR cards + Dashboard + valid-only Min/Max/Avg + Recharts (`connectNulls={false}`, `isAnimationActive={false}` fixing `DEF-P1-004`).
  - `FLOW-03` (Security Event): `triggerSimulatedRecognition` → 5-fact `accessEvent` (`recognition`, `authorization`, `actuator`, `doorState.position`, `doorState.lock`) → Security Center + Access History + Notification Center + live Topbar unread badge.
  - `FLOW-04` (Face Management): ADMIN enrollment/activation/deletion requests → consent & typed-name confirmation → simulated Pi confirmation → `faceUsers` & `auditLogs` (zero camera access, zero image upload, zero fabricated pose callbacks).
  - `FLOW-05` (User Authorization): Simulated role switcher + User Management CRUD with last-ADMIN protection (`LAST_ADMIN`) and permission-denied views.
  - `FLOW-06` (Automation): Rule CRUD (temp/motion/schedule/notify; `door-01`/unlock strictly forbidden) + simulated trigger via shared `sendDeviceCommand` (never mutating `reportedState` directly).
  - `FLOW-07` (Offline Recovery): `ESP32_OFFLINE` / `RASPBERRY_PI_OFFLINE` / `MQTT_DISCONNECTED` → fail-fast command rejection → `NORMAL` recovery without replaying expired commands.
- **CSV Export Hardening (`src/shared/utilities/csv.ts`):** Neutralizes spreadsheet formula injection (`^[=+\-@\t\r]` prefixed with `'`) and excludes biometric/sensitive fields.
- **Diagnostics Honesty (`DiagnosticsPage.tsx`):** Firebase explicitly reports **`NOT CONNECTED / DEFERRED`** (Phase 3); Raspberry Pi card carries explicit `ISSUE-03` warning (`throttled=0x50005` unresolved).
