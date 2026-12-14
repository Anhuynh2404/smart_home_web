# ANDROID SPEC (DEFERRED)

> **Status: DEFERRED.** Per Phase 0 Website Specification scope, current development is **WEBSITE ONLY**. No Android application code or Android specification updates are being performed now. This file is preserved only for future reference when Android work (Google AI Studio) is scheduled; any future Android client must conform to the shared contracts in `docs/DATABASE_SCHEMA.md` and `docs/API_CONTRACT.md`.

> **Provenance warning:** No Android project or Android spec was found in the inspected workspaces (and `Smart_Home_AI_Ws/SPEC.md` was unreadable). This document defines the **contract the Android app must honour**; implementation choices (Kotlin/Compose etc.) are **assumptions**. Nothing here is verified against existing Android code.

## 1. Assumed stack

Kotlin, Jetpack Compose + Material 3, MVVM + Repository, Hilt, Coroutines/Flow, Firebase Android SDK (Auth, RTDB, Functions, Messaging, App Check/Play Integrity), min SDK per project (to confirm).

## 2. Shared-backend obligations

1. Use the same RTDB paths, JSON schemas (`/contracts`, generate Kotlin data classes or validate in tests), callable functions and error codes.
2. Never write `desiredState`, `commands`, roles, face data directly; use callables.
3. Render `desiredState` vs `reportedState`; show pending/failed/offline exactly as web (same status vocabulary).
4. FCM: data messages; handle `alert` types; deep links to alert/device; notification channels (Critical alerts, Device status, Face requests); no PII in payload; refresh token → `registerFcmToken`.
5. Session handling identical to web: role from claims + server re-check; force sign-out on `MEMBER_DISABLED`.
6. i18n: `values/strings.xml` (en) + `values-vi/` – keys mirror web `messageKey`s from the glossary in UI_DESIGN_SYSTEM §6.
7. Theme: tokens from UI_DESIGN_SYSTEM mapped to Material 3 color roles (light/dark, dynamic color **off** for brand consistency).
8. Face features: same limits as web – metadata, enrollment status, activation/deletion requests; **no camera capture of faces in the Android app**, no upload of any face image.
9. Remote unlock: not implemented/hidden in MVP.
10. Offline: RTDB persistence enabled for read cache of non-sensitive paths only; commands disabled when offline (no queued control).

## 3. Screens (parity with web modules)

Login, Overview, Devices/Detail, Analytics, Security (alerts), Faces (list + enroll progress), Access history, Users (admin), Automation (view/toggle; builder optional on mobile), Diagnostics (read-only), Event logs (read-only), Settings. Phone-first navigation: bottom bar (Overview, Devices, Security, Analytics, More).

## 4. Android-specific risks

- FCM delivery under Doze/OEM battery policies (best-effort; critical alerts use high priority).
- Token handling on device (use Android Keystore-backed Firebase persistence; no custom credential storage).
- `google-services.json` is non-secret but project-specific; per-environment build flavors (dev/staging/prod) with emulator host for debug only.
- Rooted device/tamper: App Check Play Integrity.

## 5. Acceptance (when Android work is scheduled)

Contract tests: Kotlin parsing of every JSON fixture in `/contracts/fixtures`; instrumentation test against emulator: login, send command, see ack. Android work is **not in this repository's scope** for the web phases; parity is verified through shared fixtures and the glossary. Needs your decision on who implements it (D-02).
