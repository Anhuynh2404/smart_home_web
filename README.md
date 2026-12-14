# Smart Home IoT — Smart Home Management Website (`V0.2-dev`)

Website-only management dashboard for the Smart Home IoT project (ESP32-C3 + Raspberry Pi 3B + local FaceService). Built with React, TypeScript (`strict`), Vite, Tailwind CSS, shadcn/ui patterns, Lucide Icons, Recharts, React Router, and `react-i18next` (`vi`/`en`).

> **Phase 1 Status (`V0.2-dev`):** UI Design System & Project Foundation running on isolated `MockDataProvider` and `MockFaceServiceProvider`. No production Firebase backend, real MQTT broker, ESP32 control, or live facial recognition is connected in this phase.

## Prerequisites
- Node.js `v24.21.0` (or ≥ 20 LTS)
- npm `11.19.0`
- Git `2.55.0`
- *(Phase 3 only)* JDK ≥ 11 and Firebase CLI for Emulator Suite

## Quick Start
```powershell
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

## Available Scripts
| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite local development server (mock data mode) |
| `npm run typecheck` | Run TypeScript strict check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (includes architectural layer-boundary rules) |
| `npm run format:check` | Verify Prettier formatting |
| `npm run test` | Run all Vitest suites (`unit`, `component`, `contracts`) |
| `npm run test:unit` | Run pure Domain & service unit tests |
| `npm run test:component` | Run React Testing Library component tests |
| `npm run test:contracts` | Run Ajv JSON Schema contract tests |
| `npm run test:e2e` | Run Playwright E2E & responsive visual tests |
| `npm run build` | Production build (refuses `VITE_DATA_PROVIDER=mock`) |
| `npm run build:demo` | Explicit demo artifact build (`dist-demo/`, clearly labeled) |
| `npm run verify:docs` | Run Phase 0 specification consistency checks |

## Mock Mode & Production Safety
- In development (`npm run dev`), `MockDataProvider` and `MockFaceServiceProvider` are active with a permanent **DEMO MODE — SIMULATED DATA** banner.
- Production builds (`npm run build`) **refuse** `VITE_DATA_PROVIDER=mock` at build time (`vite.config.ts`) and fail safely at runtime (`providerFactory.ts`) when no real `FirebaseDataProvider` is configured.
- Remote door unlocking is excluded from MVP (`SYS-FR-017`, `SEC-007`), and biometric images/embeddings are strictly prohibited in all cloud-facing schemas (`SYS-NFR-004`, `SEC-006`).

## Documentation
- [docs/MASTER_SPEC.md](docs/MASTER_SPEC.md) — Approved Phase 0 specification baseline (`V0.1.1-dev` → `V0.2-dev`)
- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) — Modular 4-layer frontend architecture
- [docs/PHASE_1_IMPLEMENTATION.md](docs/PHASE_1_IMPLEMENTATION.md) — Phase 1 technical implementation notes
- [reports/phase-1/GATE_1_REPORT.md](reports/phase-1/GATE_1_REPORT.md) — Phase 1 Gate evaluation
