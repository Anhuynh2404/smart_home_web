# Changelog

## V0.5-dev (2026-12-17) — Gate 4 AUTHORIZED WITH WAIVER (Simulation-Only)

- Branch `phase-4/esp32-mqtt-integration`: implemented emulator-only Python Cloud Bridge (`gateway/cloud_bridge/`), separate ESP32-C3 MQTT 3.1.1 simulator (`tools/mqtt-node-simulator/`), least-privilege gateway provisioning/refresh/revocation (`OP-GW-001..003`, `revokeGatewayCredential` per `ADR-010`), hardened `database.rules.json`, and loopback-only Mosquitto config helper (`deploy/mosquitto/`).
- Verified simulation evidence: Python `unittest` 12/12 & `pytest` 12/12 PASS (0 skipped); Playwright Demo E2E 13/13 PASS (Phase 1 4/4 + Phase 2.1 9/9); typecheck/lint/Functions build PASS; Vitest 49/49, RTDB Rules 9/9, integration/gateway auth 9/9, Playwright Emulator 3/3; browser round-trip 100/100 commands (50 lamp + 50 fan) with p50 274 ms, p95 357 ms, max 577 ms, 0 timeouts (`p95 <= 3 s`).
- Explicit waiver recorded on 2026-12-17: real hardware (`G4-AC-011` / `HW-P4-001` — Pi 3B, ESP32-C3, real loads, physical boot OFF, LAN-only, soak) remains `BLOCKED`; `PARTIAL` end-to-end simulation items in `reports/phase-4/TRACEABILITY_MATRIX.md`, broker per-topic RETAIN enforcement, cold-start Emulator login check, and `DEF-P3-002` (8 moderate advisories in `functions/`) remain open. No cloud/Blaze deployment, no remote push, no Phase 5 implementation.

## V0.4-dev (2026-12-17) — Gate 3 CLOSED / PASS

- Release baseline: merge commit 0335b93 (PR #7), with Local Emulator Suite coverage for Auth, RTDB, and Cloud Functions.
- Backend authorization, command lifecycle (15 s TTL / 10 s ACK deadline), provider separation, and local mock gateway validated in the recorded Gate 3 evidence.
- Historical evidence: 13/13 gate criteria; 49/49 unit/component/contract, 6/6 Rules, 8/8 integration, 3/3 emulator E2E, 9/9 demo regression.
- DEF-P3-002 remains open: nine moderate transitive Functions advisories in the Gate 3 audit. No staging or cloud deployment, Blaze billing, or hardware acceptance.
- User approved ADR-007/008/009/010/018. Phase 4 begins with simulation after separate plan approval; implementation is not part of this release.
