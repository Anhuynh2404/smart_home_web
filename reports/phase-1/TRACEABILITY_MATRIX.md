# Phase 1 Requirements Traceability Matrix (`V0.2-dev`)

All system-level test cases `TC-001`..`TC-055` in `docs/TEST_PLAN.md` remain **`NOT RUN`** (no hardware, MQTT, or live Firebase backend was executed in Phase 1). Phase 1 subordinate test IDs (`TC-P1-*`) map Phase 1 artifacts accurately by verification scope.

| Requirement ID | Phase 1 Artifact | Test ID / File | Verification Method | Actual Result | Verification Scope | Evidence |
|---|---|---|---|---|---|---|
| `SYS-CON-001` | Website-only repo; `ANDROID_SPEC.md` `DEFERRED` | `VER-02` | Inspection | **PASS** | Fully verified (Phase 1) | `reports/phase-0/GATE_0_CLOSURE.md` |
| `SYS-CON-004` | No Firebase deploy or billing | `package.json`, `vite.config.ts` | Inspection | **PASS** | Fully verified (Phase 1) | `package.json` |
| `SYS-CON-007` | `src/data/mocks/`, `vite.config.ts`, `providerFactory.ts` | `TC-P1-UNIT-04` (`staleAndSync.test.ts`), prod mock-refusal build | Unit + Build Test | **PASS** | Fully verified (Phase 1) | `TEST_REPORT.md` |
| `SYS-FR-005` | `src/domain/services/commandStateMachine.ts` | `TC-P1-UNIT-01` (`commandStateMachine.test.ts`) | Unit Test | **PASS** | Partially verified (domain logic only; no live gateway/node) | `TEST_REPORT.md` |
| `SYS-FR-006` | `src/domain/services/stateSync.ts`, `DeviceCard.tsx` | `TC-P1-UNIT-03`, `TC-P1-COMP-01` | Unit + Component | **PASS** | Partially verified (domain + UI; no live hardware) | `TEST_REPORT.md` |
| `SYS-FR-007` | `commandStateMachine.ts` (dedupe, expiry, out-of-order) | `TC-P1-UNIT-01` | Unit Test | **PASS** | Partially verified (domain logic only) | `TEST_REPORT.md` |
| `SYS-FR-009` | `accessEvents.schema.json` (5 independent facts) | `TC-P1-CONTRACT-01` (`schemas.test.ts`) | Contract Test | **PASS** | Partially verified (schema/contract only) | `TEST_REPORT.md` |
| `SYS-FR-014` | `src/domain/services/permissions.ts` | `TC-P1-UNIT-04` | Unit Test | **PASS** | Mock-only verification (UI only; backend RBAC is Phase 3) | `TEST_REPORT.md` |
| `SYS-FR-017` | `commands.schema.json`, `devices.schema.json`, `automation.schema.json`, `MockDataProvider.ts` | `TC-P1-CONTRACT-01`, `TC-P1-UNIT-04` | Contract + Unit | **PASS** | Partially verified (contract + mock; backend/MQTT in Phase 3–4) | `TEST_REPORT.md` |
| `SYS-NFR-003` | `src/domain/services/staleData.ts`, `SensorCard.tsx` | `TC-P1-UNIT-02`, `TC-P1-COMP-01` | Unit + Component | **PASS** | Partially verified (domain + UI) | `TEST_REPORT.md` |
| `SYS-NFR-004` | All 16 `contracts/schemas/*.schema.json` | `TC-P1-CONTRACT-01` (`schemas.test.ts`) | Contract Test | **PASS** | Partially verified (contracts/fixtures; runtime Phase 3/5) | `TEST_REPORT.md` |
| `SYS-NFR-012` | `contracts/schemas/*.schema.json` + `src/domain/entities/index.ts` | `TC-P1-CONTRACT-01` (`schemas.test.ts`) | Contract Test | **PASS** | Partially verified (Website Ajv; Python gateway in Phase 4) | `TEST_REPORT.md` |
| `SEC-006` | Biometric key rejection in schemas | `TC-P1-CONTRACT-01` | Contract Test | **PASS** | Partially verified (schema level) | `TEST_REPORT.md` |
| `SEC-007` | Remote unlock rejection in schemas & mock provider | `TC-P1-CONTRACT-01`, `TC-P1-UNIT-04` | Contract + Unit | **PASS** | Partially verified (contract + mock) | `TEST_REPORT.md` |
| `WEB-FR-007` | `DeviceCard.tsx` (desired vs reported + `OPEN_LOOP`) | `TC-P1-COMP-01` (`components.test.tsx`) | Component Test | **PASS** | Mock-only verification | `TEST_REPORT.md` |
| `WEB-FR-010` | `SensorCard.tsx` (invalid/stale/unavailable) | `TC-P1-COMP-01` | Component Test | **PASS** | Mock-only verification | `TEST_REPORT.md` |
| `WEB-FR-030` | `vite.config.ts`, `providerFactory.ts`, `AppShell.tsx` demo banner | `TC-P1-UNIT-04`, prod mock-refusal build | Unit + Build Test | **PASS** | Fully verified (Phase 1) | `TEST_REPORT.md` |
| `WEB-FR-031` | `LoadingState`, `EmptyState`, `ErrorState`, `OfflineState`, `ModulePlaceholderPage` | `TC-P1-COMP-01`, `10-representative-states.png` | Component + Visual | **PASS** | Partially verified (components; full 15 pages in Phase 2) | `reports/phase-1/evidence/10-representative-states.png` |
| `WEB-FR-032` | `AppShell.tsx` responsive sidebar & drawer | `tests/e2e/foundation.spec.ts` | E2E + Visual | **NOT RUN / INCOMPLETE** | Skipped per user instruction (8/10 PNGs captured) | `TEST_REPORT.md` |
| `WEB-FR-033` | `src/i18n/locales/{vi,en}/common.json` | `TC-P1-UNIT-04`, E2E test 3 (`08`/`09` PNGs) | Unit + E2E | **PASS** | Fully verified (Phase 1 keys) | `reports/phase-1/evidence/08-vietnamese-interface.png` |
| `WEB-NFR-003` | `src/domain/services/*` | `TC-P1-UNIT-01..04` | Unit Test | **PASS** | Fully verified (Phase 1 domain) | `TEST_REPORT.md` |
| `WEB-NFR-004` | `tsconfig.json` (`strict: true`), `eslint.config.js`, `.prettierrc` | `typecheck`, `lint`, `format:check` | Static Analysis | **PASS** | Fully verified (Phase 1) | `TEST_REPORT.md` |
| `WEB-NFR-006` | `eslint.config.js` `no-restricted-imports` layer rules | `npm run lint` | Static Analysis | **PASS** | Fully verified (Phase 1) | `TEST_REPORT.md` |
| All other `SYS-*`, `WEB-*`, `SEC-*` | Deferred to Phases 2–8 | `TC-001`..`TC-055` | N/A | **NOT RUN** | Not applicable in Phase 1 | `docs/TEST_PLAN.md` |
