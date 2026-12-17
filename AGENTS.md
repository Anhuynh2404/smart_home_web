# AGENTS.md – Mandatory Working Rules for AI Agents

Read [docs/MASTER_SPEC.md](docs/MASTER_SPEC.md) first. The specification files in `docs/` are the engineering contract; never diverge silently — propose a specification update and ADR for user approval first.

## 1. Project & Scope

- **Project:** Smart Home IoT – Smart Home Management Website (`V0.5-dev` Gate 4 `AUTHORIZED WITH WAIVER` on 2026-12-17, Simulation-Only on Local Emulator + loopback Mosquitto, real hardware `BLOCKED`; Phase 3 `V0.4-dev` Gate 3 CLOSED/PASS on 2026-12-17; Phase 0 `V0.1.1-dev` Gate 0 CLOSED/PASS; Phase 1 `V0.2-dev` transitioned `AUTHORIZED WITH WAIVER`; Phase 2 / 2.2 `V0.3.3-dev` Gate 2 CLOSED/PASS on 2026-12-14).
- **Current Scope:** **WEBSITE ONLY** (plus shared Firebase backend and IoT Gateway integration contracts designed to be reusable by a future Android app).
- **Out of Scope Now:** Android/iOS native apps (`docs/ANDROID_SPEC.md` is preserved as `DEFERRED`). Do not generate mobile app source code.
- **Communication:** Report and communicate with the user in **Vietnamese**; use standard **English** for source code, technical identifiers, architecture components, and engineering terminology.

## 2. Documentation Hierarchy

On any conflict, the higher document governs:

1. External read-only contract: `D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge\SPEC.md` (for facial recognition module constraints; **never modify or delete**).
2. `docs/MASTER_SPEC.md`
3. `docs/SECURITY_SPEC.md`
4. `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACT.md`, `docs/MQTT_PROTOCOL.md`
5. `docs/SYSTEM_ARCHITECTURE.md`
6. `docs/WEBSITE_SPEC.md`
7. `docs/UI_DESIGN_SYSTEM.md`
8. `docs/TEST_PLAN.md`

## 3. Source Code Ownership & Workspace Conventions

- **Antigravity Agent (this repo `smart_home_web`):** owns `docs/`, `contracts/`, Website (`src/`), Firebase config/rules/Functions, and gateway integration artifacts once approved in their respective phases.
- **External repositories (DO NOT MODIFY from here):**
  - `D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge\` — owned by the facial recognition module owner; request interface hooks (`DEP-02`) via the user.
  - ESP32-C3 firmware — do not modify unless explicitly assigned in Phase 4.
  - Future Android app (Google AI Studio) — DEFERRED; will consume `contracts/` and `API_CONTRACT.md`.
- **Host environment:** Windows / PowerShell 5.1 (no `&&`; use `;` and check exit codes). Prefer `npm run` scripts once initialized in Phase 1.

## 4. Development Phases & Acceptance Gates

Follow the 10-phase roadmap in `docs/MASTER_SPEC.md` §12 (`PHASE 0` V0.1-dev → `PHASE 9` V1.0-release).

1. Work **one phase at a time**.
2. Phase 4 simulation gate (`V0.5-dev`) is `AUTHORIZED WITH WAIVER` per 2026-12-17 approval (real hardware `G4-AC-011` remains `BLOCKED`; `PARTIAL` items tracked in `reports/phase-4/GATE_4_REPORT.md`). Do not begin real hardware bench execution or Phase 5 implementation until the user selects and approves the next-step plan. Per phase: plan → confirm acceptance criteria → implement **only approved scope** → run real verification/tests → record evidence in `reports/phase-N/` and defects in `reports/defects.md` → present Vietnamese report → **STOP and wait for explicit user approval**.
3. Never mark a gate `PASS` before user approval; use `PENDING APPROVAL` when work is complete and awaiting sign-off.
4. Security controls (authentication, backend authorization, schema validation, biometric privacy) are built **alongside** the features they protect, never deferred until Phase 6.

## 5. Requirement, Architecture & Contract Management

- Use unique IDs: `SYS-FR-XXX`, `SYS-NFR-XXX`, `SYS-CON-XXX`, `WEB-FR-XXX`, `WEB-NFR-XXX`, `SEC-XXX`, `TC-XXX`, `ADR-XXX`.
- Classify facts vs proposals using `CONFIRMED`, `PROPOSED`, `TBD`, `CONFLICT`, `BLOCKED`.
- Never mark an `ADR-XXX` as `APPROVED` without explicit user authorization.
- Shared JSON Schemas in `contracts/` (created in Phase 1) are the single source of truth; any breaking change requires a `schemaVersion` bump, migration plan, ADR, and user approval.
- Keep `MockDataProvider` strictly separated from `FirebaseDataProvider` (`src/mocks/`); production builds must refuse mock mode.

## 6. Hard Security & IoT Rules

- **Backend authorization only:** UI role checks are cosmetic; enforce RBAC (`ADMIN`, `MEMBER`, `VIEWER`) in Cloud Functions and deny-by-default RTDB Rules.
- **State honesty:** Separate `desiredState` and `reportedState`; never show `SUCCESS` before a valid device/Pi acknowledgement; never treat recognition success as proof the physical door opened.
- **Command integrity:** Unique `commandId` (ULID), `expiresAt`, `ackDeadline`, idempotency (`clientRequestId`), duplicate/expired/offline handling.
- **No remote door unlock** in the MVP (no API, UI, automation action, or MQTT mapping).
- **Biometric privacy:** Never upload, retrieve, transmit, or store face images or embeddings (or keys `image`, `photo`, `embedding`, `vector`, `template`, `faceData`) in Firebase, MQTT, logs, notifications, or exports. Enrollment and deletion require Raspberry Pi confirmation.
- **No secrets in repo or frontend:** Never commit `.env*`, service-account JSON, broker passwords, or private keys.
- **Broker isolation:** Never expose Mosquitto publicly; gateway connects outbound-only to Firebase.
- **Physical safety:** Emergency egress must remain mechanical and independent of cloud, MQTT, or FaceService. Real-door deployment stays `RESTRICTED` until presentation-attack testing is completed.

## 7. Testing & Evidence Obligations

- Allowed statuses only: `PASS`, `FAIL`, `BLOCKED`, `NOT RUN`.
- Never fabricate metrics, logs, screenshots, or test results. Never cite face-edge Phase 0 synthetic benchmark numbers as system accuracy or performance.
- All unexecuted tests must remain `NOT RUN`; hardware-dependent tests without hardware must be marked `BLOCKED`.

## 8. Prohibited Actions

Agents MUST NOT:

- Invent unapproved requirements or silently alter approved contracts.
- Expose credentials or enable paid cloud services/billing without explicit user approval.
- Deploy Firebase infrastructure or write production application code during Phase 0.
- Remove existing functionality or bypass security restrictions.
- Start the next phase before the current gate is approved by the user.

## 9. Git & Version Workflow (from Phase 1)

- Protected `main`; work on `phase-N/<topic>` branches; small scoped commits using Conventional Commits (`docs:`, `feat:`, `fix:`, `test:`, `chore:`).
- Tag each approved gate (`V0.1-dev` … `V1.0-release`) and update `CHANGELOG.md`.

## 10. Environment Observations (Updated Phase 3)

- Node `v24.21.0`, npm `11.19.0`, Git `2.55.0.windows.5` verified.
- Temurin OpenJDK `21.0.13.1 LTS` (`javac 21.0.13.1`) installed and verified on host (`JAVA_HOME` configured).
- `firebase-tools` `15.37.0` verified on host (requires unsandboxed execution on Windows for port binding & configstore).
- `D:\anhc_ws\Smart_Home_AI_Ws\SPEC.md` was access-denied (not read).
