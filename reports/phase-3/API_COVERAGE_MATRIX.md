# PHASE 3 API COVERAGE MATRIX (`V0.4-dev`)

Mapping against `docs/API_CONTRACT.md` for all Website-facing operations in Phase 3 (`Local Emulator Suite`).

| Operation ID | Name / Function | Transport | Roles Allowed | Status | Verification |
|---|---|---|---|---|---|
| `OP-AUTH-001` | `getMySession` | Callable v2 | `ADMIN`, `MEMBER`, `VIEWER` | **IMPLEMENTED** | Integration + E2E PASS |
| `OP-AUTH-002` | `revokeMySessions` | Callable v2 | `ADMIN`, `MEMBER`, `VIEWER` | **IMPLEMENTED** | Functions build + loaded |
| `OP-AUTH-003` | Password reset / Sign in | Firebase Auth SDK (Emulator) | Public / Authenticated | **IMPLEMENTED** | E2E Login/Error/Logout PASS |
| `OP-DEV-001..002` | Devices list & detail | RTDB `onValue` (`homes/{id}/devices`) | Active member | **IMPLEMENTED** | Rules + E2E Cross-session PASS |
| `OP-SEN-001..002` | Sensors & hourly history | RTDB `onValue` (`sensors`, `telemetryHistory/hourly`) | Active member | **IMPLEMENTED** | Rules + Seed + E2E PASS |
| `OP-CMD-001` | `sendDeviceCommand` | Callable v2 | `ADMIN`, `MEMBER` | **IMPLEMENTED** | Integration (15s/10s, idem, offline, door block) + E2E PASS |
| `OP-CMD-002` | Command status observation | RTDB `onValue` (`commands`) | `ADMIN` all / `MEMBER` own | **IMPLEMENTED** | Rules + Integration PASS |
| `OP-CMD-003` | `sweepExpiredCommands` | Callable v2 (Emulator sweep) | `ADMIN`, `MEMBER` | **IMPLEMENTED** | Loaded & callable |
| `OP-ACC-001..002` | Access history events | RTDB `onValue` (`accessEvents`) | `ADMIN`, `MEMBER` | **IMPLEMENTED** | Rules (append-only, bio blocked) PASS |
| `OP-FACE-001` | List face users/requests | RTDB `onValue` (`faceUsers`, `faceRequests`) | `ADMIN` (full), `MEMBER` (`faceUsers`) | **IMPLEMENTED** | Rules + Integration PASS |
| `OP-FACE-002` | `requestFaceEnrollment` | Callable v2 | `ADMIN` | **IMPLEMENTED** | Integration (consent, bio denylist, Gateway confirm) PASS |
| `OP-FACE-003` | `requestFaceActivation` | Callable v2 | `ADMIN` | **IMPLEMENTED** | Integration PASS |
| `OP-FACE-004` | `requestFaceDeletion` | Callable v2 | `ADMIN` | **IMPLEMENTED** | Integration (`confirmName`, Gateway confirm) PASS |
| `OP-FACE-005` | `cancelFaceRequest` | Callable v2 | `ADMIN` | **IMPLEMENTED** | Loaded & callable |
| `OP-NTF-001..002` | Notifications list & mark read | RTDB `onValue` + `SELF` update (`read`, `readAt`) | `SELF` (active member) | **IMPLEMENTED** | Rules PASS |
| `OP-AUTO-001..004` | Automation read / `upsertAutomation` / `deleteAutomation` | RTDB + Callable v2 | Read `ADMIN`/`MEMBER`; Write `ADMIN` | **IMPLEMENTED** | Integration (door action blocked) + Rules PASS |
| `OP-DIAG-001` | System diagnostics | RTDB `onValue` (`system/*`) | Active member | **IMPLEMENTED** | Rules + E2E PASS |
| `OP-USER-001..004` | `listHomeMembers`, `upsertMember`, `toggleMemberStatus` | Callable v2 | `ADMIN` | **IMPLEMENTED** | Integration (last-ADMIN transactional guard) PASS |
| `OP-AUD-001` | Audit logs | RTDB `onValue` (`auditLogs`) | `ADMIN` | **IMPLEMENTED** | Rules (write denied to all clients) PASS |
| `OP-LOG-001` | System events | RTDB `onValue` (`systemEvents`) | `ADMIN` | **IMPLEMENTED** | Rules + Gateway writes PASS |
| `OP-SET-001` | `updateHomeSettings` | Callable v2 | `ADMIN` | **IMPLEMENTED** | Integration RBAC PASS |
| `OP-GW-001..003` | Gateway telemetry/ack/face sync | Mock IoT Gateway (`tools/mock-gateway`) | Local Emulator Admin/Gateway | **SIMULATED (Phase 3)** | Real Pi/MQTT deferred to Phase 4/5 |
