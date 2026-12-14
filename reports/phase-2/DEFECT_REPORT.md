# Phase 2 Defect Report (`V0.3-dev`)

## 1. Carried-Forward Phase 1 Defects

| Defect ID | Severity | Description | Status in Phase 2 | Retest Status |
|---|---|---|---|---|
| `DEF-P1-004` | Low | Recharts line animation delayed drawing immediately after reload (`02-desktop-overview-dark.png`) | **FIXED** (`isAnimationActive={false}` applied to all Recharts `<Line>` series in `OverviewPage.tsx` and `EnvironmentPage.tsx`) | Visual re-screenshot deferred to pre-Phase-3 E2E pass |
| `DEF-P1-005` | Medium | Initial Playwright E2E timed out on cold Vite dev server; retest canceled per user instruction | **MITIGATION PREPARED** (`playwright.config.ts` updated to serve pre-built `dist-demo/` via `vite preview`) — remains **OPEN** until full E2E retest passes | **NOT RUN** (deferred per §24–25) |

## 2. New Phase 2 Defects

| Defect ID | Severity | Description | Root Cause | Corrective Action | Retest Status | Status |
|---|---|---|---|---|---|---|
| `DEF-P2-001` | Low | First Phase 2 verification pass failed `typecheck`, `lint`, and `build` due to unused type import `FaceServiceDiagnostics` in `src/data/mocks/simulationEngine.ts:8` | Unused type import left after refactoring `MockSimulationEngine` | Removed unused import from `src/data/mocks/simulationEngine.ts` | **PASS** (consolidated re-run `task-363`) | **CLOSED** |
