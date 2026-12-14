# Smart Home IoT — Smart Home Management Website (`V0.4-dev`)

Interactive Smart Home Management Website (**Website-only scope**; Android `DEFERRED`) built with React 18, TypeScript (`strict`), Vite 6, Tailwind CSS 3, shadcn/ui patterns, Lucide Icons, Recharts 2, React Router 7, `i18next` 26 / `react-i18next` (`vi`/`en`), Firebase SDK + Local Emulator Suite (Auth, RTDB, Cloud Functions v2), Vitest 5, and Playwright.

> **Phase 3 Status (`V0.4-dev`):** Full backend integration running strictly on **Firebase Local Emulator Suite** (`demo-smart-home-iot`) with real Authentication, deny-by-default RTDB Security Rules, 14 TypeScript Cloud Functions, `FirebaseDataProvider` / `FirebaseFaceServiceProvider`, and a controlled Mock IoT Gateway. Demo Mode (`MockDataProvider`) remains fully functional and strictly isolated. No real cloud deployment, Blaze billing, MQTT broker, ESP32 hardware, or live facial recognition is active.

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
- [docs/PHASE_3_IMPLEMENTATION.md](docs/PHASE_3_IMPLEMENTATION.md) — Phase 3 Firebase Emulator architecture summary
- [docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md) — Local Firebase Emulator Suite setup & test commands
- [reports/phase-3/GATE_3_REPORT.md](reports/phase-3/GATE_3_REPORT.md) — Gate 3 evaluation (`PENDING APPROVAL`)
