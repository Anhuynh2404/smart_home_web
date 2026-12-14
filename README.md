# Smart Home IoT — Smart Home Management Website (`V0.3.3-dev`)

Interactive Smart Home Management Website (**Website-only scope**; Android `DEFERRED`) built with React 18, TypeScript (`strict`), Vite 6, Tailwind CSS 3, shadcn/ui patterns, Lucide Icons, Recharts 2, React Router 7, `i18next` 26 / `react-i18next` (`vi`/`en`), Vitest 5, and Playwright.

> **Phase 2.2 Status (`V0.3.3-dev`):** Complete interactive business workflows across all **12 modules / 15 pages** powered by decoupled `DataProvider` / `FaceServiceProvider` abstractions (`MockDataProvider` in demo mode), hardened to **0 npm audit vulnerabilities**. No real Firebase backend, MQTT broker, ESP32 control, or live facial recognition is connected yet.

## Prerequisites

- Node.js `v24.21.0` (or ≥ 22.12 LTS)
- npm `11.19.0`
- Git `2.55.0`
- _(Phase 3 only)_ JDK 21+ LTS and project-local Firebase CLI for Local Emulator Suite

## Quick Start

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173` in your browser. Use the bottom **Floating Dev Bar** (`MÔ PHỎNG`) to switch roles (`ADMIN`/`MEMBER`/`VIEWER`), switch between the 15 simulation scenarios (`NORMAL`, `ESP32_OFFLINE`, `COMMAND_TIMEOUT`, `LATE_ACK`, `OUT_OF_ORDER_ACK`, `UNKNOWN_PERSON`, `ENROLLMENT_FAILURE`, etc.), or reset demo data deterministically.

## Available Scripts

| Command                | Purpose                                                      |
| ---------------------- | ------------------------------------------------------------ |
| `npm run dev`          | Start Vite local development server (mock simulation mode)   |
| `npm run typecheck`    | TypeScript strict check (`tsc --noEmit`)                     |
| `npm run lint`         | ESLint (includes 4-layer architecture boundary rules)        |
| `npm run format:check` | Prettier formatting check                                    |
| `npm run test`         | Run all Vitest suites (`unit`, `component`, `contracts`)     |
| `npm run test:e2e`     | Run Playwright E2E suite (serves pre-built `dist-demo/`)     |
| `npm run build`        | Production build (refuses `VITE_DATA_PROVIDER=mock`)         |
| `npm run build:demo`   | Explicit demo artifact build (`dist-demo/`, clearly labeled) |

## Safety & Isolation Guarantees

- Permanent **DEMO MODE — SIMULATED DATA** banner in development and demo builds.
- Production builds (`npm run build`) refuse `VITE_DATA_PROVIDER=mock` and fail safely if no real `FirebaseDataProvider` is configured.
- Remote door unlocking is excluded (`SYS-FR-017`, `SEC-007`); door position & lock state stay `UNKNOWN` without physical feedback.
- No facial images or biometric embeddings are collected, processed, stored, or exported (`SYS-NFR-004`, `SEC-006`).

## Documentation & Reports

- [docs/MASTER_SPEC.md](docs/MASTER_SPEC.md) — Approved specification baseline
- [docs/PHASE_2_IMPLEMENTATION.md](docs/PHASE_2_IMPLEMENTATION.md) — Phase 2 technical summary
- [reports/phase-2/GATE_2_REPORT.md](reports/phase-2/GATE_2_REPORT.md) — Gate 2 evaluation
- [reports/phase-2/VERIFICATION_DEBT.md](reports/phase-2/VERIFICATION_DEBT.md) — Carried-forward Phase 1/2 verification debt
