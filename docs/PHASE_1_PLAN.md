# PHASE 1 PLAN — UI Design System & Project Foundation

- **Target Version:** `V0.2-dev`
- **Baseline Reference:** `V0.1.1-dev` (Phase 0 Final Review)
- **Status:** PROPOSED — **DO NOT IMPLEMENT UNTIL GATE 0 AND REQUIRED PHASE 1 ADRS ARE APPROVED**

## 1. Objective

Establish the clean, modular Website project foundation, responsive application shell, Light/Dark design system, Vietnamese/English localization, reusable UI components, shared JSON Schema contracts, pure Domain logic, and automated test harness — **strictly without** production Firebase deployment, real hardware/MQTT integration, or full implementation of all 15 pages.

## 2. Entry Criteria

1. Gate 0 Final Review (`G0R-AC-001`..`G0R-AC-014`) marked `PASS` with explicit user approval.
2. Minimum required Phase 1 ADRs approved by user: `ADR-001`, `ADR-003`, `ADR-004` (DEFERRED), `ADR-011`, `ADR-021`.
3. Local Node.js (`v24.21.0`), npm (`11.19.0`), and Git (`2.55.0`) available (verified in Phase 0). **JDK is NOT required for Phase 1** (Firebase Emulator Suite belongs to Phase 3).

## 3. Approved Scope (In-Scope)

### 3.1 Project Foundation

- React + TypeScript (`strict: true`, no unapproved `any`) + Vite.
- Clean 4-layer frontend folder structure: `src/presentation/` (or `src/features/`, `src/components/`), `src/application/`, `src/domain/`, `src/data/` (`DataProvider`, `FaceServiceProvider`, `src/mocks/`).
- ESLint (including layer-boundary import rules per `WEB-NFR-006`) + Prettier + build configuration that **fails production build** if `VITE_DATA_PROVIDER=mock` (`SYS-CON-007`, `WEB-FR-030`).

### 3.2 Application Shell

- Collapsible responsive sidebar (`256px` ↔ `64px` on desktop, drawer on `< 768px`) with 4 navigation groups.
- Topbar (sidebar toggle, breadcrumb/title, connection status pill, permanent `DEMO DATA` banner in mock mode, notification bell stub, `VI`/`EN` switcher, `Light`/`Dark`/`System` theme switcher, user menu stub).
- Main content layout, React Router route definitions for all 15 routes (`WEB-P01`..`WEB-P15` using lightweight placeholder shells), global Error Boundary, and 404 Not Found page.

### 3.3 Design System & Localization

- CSS variable token system (`UI_DESIGN_SYSTEM.md` §2) wired into Tailwind CSS for Light Mode and Dark Mode (`prefers-color-scheme` default, persisted in `localStorage`).
- Typography (`Inter` with Vietnamese diacritics + monospace for IDs + `tabular-nums`), 4px spacing grid, radius, elevation, Lucide icons.
- `react-i18next` with complete `vi.json` and `en.json` baseline keys + automated key-parity test (`WEB-FR-033`).
- Accessibility baseline: focus rings, keyboard navigation, landmarks, `aria-live`, contrast check (`WEB-NFR-001`, `WEB-NFR-008`).

### 3.4 Reusable Components (shadcn/ui based)

`Button`, `Card`, `StatusBadge` (all 11 states: `ONLINE`, `OFFLINE`, `ON`, `OFF`, `UNKNOWN`, `PENDING`, `SUCCESS`, `FAILED`, `TIMEOUT`, `STALE`, `WARNING`), `DeviceCard` (explicit requested vs reported state + `feedbackMode=OPEN_LOOP` honesty), `SensorCard` (valid/invalid/stale handling), `LoadingState`, `EmptyState`, `ErrorState`, `OfflineState`, `ConfirmDialog` (including typed-name destructive variant), `PageHeader`.

### 3.5 Shared Contracts & Domain Layer

- Machine-readable JSON Schemas (`contracts/*.schema.json`, Draft 2020-12, `additionalProperties: false`, forbidden biometric keys rejected) covering all entities and operations in `DATABASE_SCHEMA.md`, `API_CONTRACT.md`, and `MQTT_PROTOCOL.md`.
- Valid and invalid JSON fixtures (`contracts/fixtures/`) including biometric-key rejection fixtures and remote-unlock rejection fixtures.
- Pure TypeScript Domain layer: generated/aligned types, command state machine (`PENDING/SENT/SUCCESS/FAILED/TIMEOUT/EXPIRED` + transition guard), `isStale()`, `deriveSyncState()`, RBAC capability helper (`ADMIN/MEMBER/VIEWER`).
- `DataProvider` and `FaceServiceProvider` interfaces + minimal `MockDataProvider` / `MockFaceServiceProvider` stubs clearly labeled `[SIMULATED]` for component/shell verification.

### 3.6 Test Foundation

- Vitest + React Testing Library + Ajv contract tests + Playwright (desktop `1280px`, tablet `768px`, mobile `360px`).
- Automated verification of: production build, mock-mode prod-build rejection, routes & 404, responsive shell (zero horizontal scroll at `360px`), Light/Dark theme switch, `VI`/`EN` switch & key parity, domain unit tests, contract validation tests.

## 4. Explicit Out-of-Scope (Prohibited in Phase 1)

- Production Firebase deployment, Firebase project creation, or paid billing activation.
- Firebase Emulator Suite integration (deferred to Phase 3).
- Real MQTT communication or Mosquitto setup (Phase 4).
- Actual ESP32-C3 control or firmware edits (Phase 4).
- Actual door lock control or real facial recognition integration (Phase 5).
- Full feature implementation of all 15 Website pages (Phase 2).
- Android/iOS application code (DEFERRED).

## 5. Dependencies & Environment Readiness

| Dependency                                                                  | Classification                                | Status (Phase 0)                                                                  |
| --------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------- |
| Node.js `v24.21.0` & npm `11.19.0`                                          | REQUIRED FOR PHASE 1                          | Ready                                                                             |
| Git `2.55.0`                                                                | REQUIRED FOR PHASE 1                          | Ready                                                                             |
| Vite, React, TypeScript, Tailwind, shadcn/ui, Vitest, Ajv, ESLint, Prettier | REQUIRED FOR PHASE 1                          | To install via `npm` after Phase 1 approval                                       |
| Playwright + browser binaries                                               | REQUIRED FOR PHASE 1                          | To install via `npm` / `npx playwright install` after approval (requires network) |
| Firebase CLI & JDK                                                          | REQUIRED FOR PHASE 3                          | Not needed for Phase 1                                                            |
| Python, Mosquitto, ESP32-C3, Pi 3B                                          | REQUIRED FOR HARDWARE INTEGRATION (Phase 4–5) | Not needed for Phase 1                                                            |

## 6. Planned Deliverables

1. Initialized Vite + React + TS project (`package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.*`, `tailwind.config.*`).
2. `contracts/*.schema.json` + `contracts/fixtures/` + Ajv test suite.
3. `src/domain/` pure modules + unit tests.
4. `src/data/` (`DataProvider`, `FaceServiceProvider`, minimal mock stubs).
5. `src/components/` (design tokens + 11 reusable components) + `src/app/` (shell, routes, error boundary, 404).
6. `src/locales/{vi,en}.json` + parity test.
7. `reports/phase-1/REPORT.md` + test logs + screenshots + `reports/defects.md`.

## 7. Phase 1 Test Cases & Acceptance Criteria (Gate 1)

- **Applicable TCs (Phase 1 subset):** `TC-031` (schema biometric-key rejection subset), `TC-046` (DataProvider & prod mock exclusion), `TC-047` (shell responsive, VI/EN parity, Light/Dark, contrast, a11y), `TC-053` (Ajv contract tests, `tsc --noEmit`, `eslint` boundaries, domain unit tests), plus domain unit coverage for `TC-010` (`isStale`), `TC-013`/`TC-019`/`TC-055` (command state machine transitions & out-of-order guard).
- **Gate 1 Exit Criteria:**
  1. `npm run build` succeeds with `VITE_DATA_PROVIDER=firebase` and **fails** with `VITE_DATA_PROVIDER=mock`.
  2. `tsc --noEmit` and `npm run lint` pass with 0 errors.
  3. All Vitest unit, component, i18n parity, and Ajv contract tests pass.
  4. Playwright shell smoke tests pass across `360px`, `768px`, `1280px` in Light/Dark and `VI`/`EN`.
  5. Zero secrets in repo/build; zero Firebase prod deployment; evidence stored in `reports/phase-1/`.
  6. Explicit user approval of Gate 1.

## 8. Risks & Mitigations

- **Playwright browser download in sandbox:** Network-gated commands require user approval (`BypassSandbox: true`) when installing npm/Playwright binaries; split install vs sandboxed test runs.
- **Node 24 compatibility with Vite/Tailwind/ESLint versions:** Pin compatible stable versions and verify via `npm run build` and `npm test` immediately after scaffold.
- **Mock-vs-contract drift:** Validate all mock fixtures against `contracts/*.schema.json` in CI so mock data can never diverge from the approved contract.
