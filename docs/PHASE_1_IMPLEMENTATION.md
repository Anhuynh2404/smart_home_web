# Phase 1 Implementation Summary (`V0.2-dev`)

- **Phase:** PHASE 1 — UI Design System & Project Foundation
- **Baseline:** Phase 0 `V0.1.1-dev` (Gate 0 CLOSED/PASS on 2026-12-14)
- **Approved ADRs in Force:** `ADR-001`, `ADR-003`, `ADR-011`, `ADR-021` (`ADR-004` confirmed `DEFERRED`; all other ADRs remain `PROPOSED`/`DEFERRED`).

## Installed Core Dependencies (verified in `package.json` & `package-lock.json`)
- **Runtime:** `react@^18.3.1`, `react-dom@^18.3.1`, `react-router-dom@^6.28.0`, `lucide-react@^0.469.0`, `recharts@^2.15.0`, `i18next@^24.2.0`, `react-i18next@^15.4.0`, `@radix-ui/react-dialog@^1.1.4`, `@radix-ui/react-tooltip@^1.1.6`, `@radix-ui/react-slot@^1.1.1`, `class-variance-authority@^0.7.1`, `clsx@^2.1.1`, `tailwind-merge@^2.6.0`.
- **Tooling & Testing:** `vite@^6.0.7`, `typescript@^5.7.2`, `tailwindcss@^3.4.17`, `ajv@^8.17.1`, `ajv-formats@^3.0.1`, `vitest@^2.1.8`, `@testing-library/react@^16.1.0`, `@playwright/test@^1.49.1`, `eslint@^9.17.0`, `prettier@^3.4.2`.

## Key Architectural Guarantees Implemented
1. **Production Mock Refusal (`SYS-CON-007`, `WEB-FR-030`):** `vite.config.ts` throws a build error if `mode === 'production'` and `VITE_DATA_PROVIDER=mock`. `providerFactory.ts` refuses silent mock fallback in production builds and renders an explicit unavailable notice. `npm run build:demo` builds an explicitly labeled `dist-demo/` artifact.
2. **State Honesty (`SYS-FR-005..007`, `WEB-FR-007..008`):** `commandStateMachine.ts` enforces immutable terminal states (`SUCCESS`, `FAILED`, `TIMEOUT`, `EXPIRED`), rejects MQTT `PUBACK` as execution success, reconciles late acks after `TIMEOUT` without mutating `TIMEOUT`, and ignores out-of-order acks (`desiredVersion < ackVersion`). `DeviceCard` displays `OPEN_LOOP` honesty notes and disables controls while `PENDING`.
3. **Biometric Privacy & Door Safety (`SYS-NFR-004`, `SYS-FR-017`, `SEC-006`, `SEC-007`):** All 16 JSON Schemas enforce `additionalProperties: false`; contract tests prove biometric keys (`image`, `photo`, `embedding`, `vector`, `template`, `faceData`) and remote door unlock actions (`UNLOCK`, `DOOR_LOCK` controllable) are rejected. `doorActuator.blocked.schema.json` marks door hardware explicitly `BLOCKED` on `ADR-005`/`ADR-006`/`ADR-013`.
4. **Known Limitations & Deferred Scope:**
   - Full business workflows for `WEB-P04`..`WEB-P15` are deferred to Phase 2.
   - Real Firebase Auth, RTDB Rules, Cloud Functions, and Emulator Suite are deferred to Phase 3 (JDK still required before Phase 3).
   - ESP32/MQTT integration (Phase 4) and Raspberry Pi `FaceService` integration (Phase 5) remain out of Phase 1 scope.
   - Playwright E2E execution was stopped mid-run per explicit user instruction ("Bỏ qua công đoạn chạy test, tiếp tục bước tiếp theo"), leaving E2E and 2 of 10 screenshots incomplete (documented transparently in `TEST_REPORT.md` and `GATE_1_REPORT.md`).
