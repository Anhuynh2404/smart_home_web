# Phase 2 Requirements Traceability Matrix (`V0.3-dev`)

All system/hardware/emulator test cases `TC-001`..`TC-055` remain **`NOT RUN`** (no live Firebase, MQTT, or physical hardware executed in Phase 2).

| Requirement Group | Phase 2 Implementation Artifacts | Verification Method (Phase 2) | Verification Scope | Status |
|---|---|---|---|---|
| `WEB-FR-001`..`004` (Auth & Route Guards) | `LoginPage.tsx`, `ForgotPasswordPage.tsx`, `AppContext.tsx`, `permissions.ts` | Unit (`TC-P1-UNIT-04`) + Inspection | Mock-only UI verification | **IMPLEMENTED** (E2E `DEFERRED`) |
| `WEB-FR-005`..`009`, `SYS-FR-003`..`007` (Dashboard & Device Control) | `OverviewPage.tsx`, `DevicesPage.tsx`, `DeviceDetailPage.tsx`, `simulationEngine.ts` | Unit (`TC-P1-UNIT-01/03`, `TC-P2-UNIT-01`) + Component (`TC-P1-COMP-01`) | Mock-only / Domain verified | **IMPLEMENTED & UNIT VERIFIED** |
| `WEB-FR-010`..`012`, `SYS-FR-001`..`002`, `SYS-NFR-003` (Environment) | `EnvironmentPage.tsx`, `SensorCard.tsx`, `staleData.ts` | Unit (`TC-P1-UNIT-02`) + Component (`TC-P1-COMP-01`) | Mock-only / Domain verified | **IMPLEMENTED & UNIT VERIFIED** |
| `WEB-FR-013`..`021`, `SYS-FR-009`..`012`, `SYS-FR-017`..`018`, `SYS-FR-020` (Security, Faces, Access) | `SecurityPage.tsx`, `FacesPage.tsx`, `AccessHistoryPage.tsx`, `csv.ts` | Unit (`TC-P2-UNIT-01`) + Contract (`TC-P1-CONTRACT-01`) | Mock-only / Contract verified | **IMPLEMENTED & UNIT/CONTRACT VERIFIED** |
| `WEB-FR-022`..`023`, `SYS-FR-014`..`015` (Users & Audit) | `UsersPage.tsx`, `LogsPage.tsx`, `simulationEngine.ts` | Unit (`TC-P2-UNIT-01`: `LAST_ADMIN`) | Mock-only UI/engine verified | **IMPLEMENTED & UNIT VERIFIED** |
| `WEB-FR-024`..`025`, `SYS-FR-019` (Automation) | `AutomationPage.tsx`, `simulationEngine.ts` | Unit (`TC-P2-UNIT-01`: door forbidden) | Mock-only UI/engine verified | **IMPLEMENTED & UNIT VERIFIED** |
| `WEB-FR-026`, `SYS-FR-013` (Notifications) | `NotificationsPage.tsx`, `AppShell.tsx` Topbar badge | Unit (`TC-P2-UNIT-01`: unread sync) | Mock-only verified | **IMPLEMENTED & UNIT VERIFIED** |
| `WEB-FR-027`..`029`, `SYS-FR-021`..`022` (Diagnostics, Logs, Settings) | `DiagnosticsPage.tsx`, `LogsPage.tsx`, `SettingsPage.tsx` | Inspection + Build/Typecheck/Lint | Implemented; E2E deferred | **IMPLEMENTED** |
| `WEB-FR-030`..`033`, `WEB-NFR-003`..`006`, `SYS-CON-001`, `SYS-CON-004`, `SYS-CON-007` | `vite.config.ts`, `providerFactory.ts`, `i18n/*`, `eslint.config.js` | Unit + Build + Lint + Format | Fully verified (Phase 2 static/unit) | **PASS** (E2E responsive `DEFERRED`) |
| `SEC-006`, `SEC-007`, `SYS-NFR-004` | `contracts/schemas/*`, `FacesPage.tsx`, `simulationEngine.ts`, `csv.ts` | Contract (`25/25 PASS`) + Unit | Schema & mock verified | **PARTIALLY VERIFIED** (backend/Pi in Phase 3–5) |
| Hardware / Firebase / Soak (`TC-001`..`TC-055`) | Out of Phase 2 scope | N/A | Not applicable in Phase 2 | **NOT RUN** |
