# FIREBASE ENVIRONMENT READINESS — PHASE 2.1 (`V0.3.2-dev`)

**Date:** 2026-12-14  
**Status:** **READY FOR EMULATOR EXECUTION (`DEBT-04` RESOLVED BY USER HOST SETUP)**

---

## 1. Verified Local Environment

| Tool / Resource | Verified Status | Evidence / Output |
|---|---|---|
| **OS / Shell** | Windows / PowerShell 5.1 | Confirmed |
| **Node.js** | `v24.21.0` | `node --version` → `v24.21.0` |
| **npm** | `11.19.0` | `npm --version` → `11.19.0` |
| **Git** | `2.55.0.windows.5` | `git --version` → `git version 2.55.0.windows.5` |
| **JDK (`java` / `javac`)** | **INSTALLED & VERIFIED (`21.0.13.1 LTS`)** | User host output: `openjdk version "21.0.13.1" 2026-11-17 LTS` (Temurin), `javac 21.0.13.1` |
| **Firebase CLI (`firebase`)** | **INSTALLED & VERIFIED (`15.37.0`)** | User host output: `firebase --version` → `15.37.0` (project-local `firebase-tools` still recommended in Phase 3 for reproducibility) |
| **Emulator & Dev Ports** | `4000, 5001, 9000, 9099, 5173, 4173` **FREE** | Verified no conflicting listeners |

---

## 2. Verified Compatibility Requirements (Phase 3 Emulator-First)

- **Java Requirement:** Current Firebase Local Emulator Suite (RTDB, Auth, Functions Emulators) requires **JDK 21 or later** (Temurin / Eclipse Adoptium OpenJDK 21 LTS recommended).
- **Node.js Runtime for Cloud Functions:** Node 20/22 LTS target in `functions/package.json` (`engines.node`); local Node `v24.21.0` works for frontend tooling, and Phase 3 should pin a compatible `firebase-tools` version locally in `devDependencies` (`npx firebase emulators:start`) to avoid global configstore `EPERM` issues.
- **Required Emulator Environment Variables (Phase 3 local only, never committed):**
  - `VITE_DATA_PROVIDER=firebase`
  - `VITE_FIREBASE_USE_EMULATORS=true`
  - `VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`
  - `VITE_FIREBASE_RTDB_EMULATOR_HOST=127.0.0.1:9000`
  - `VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST=127.0.0.1:5001`

---

## 3. Concise Windows JDK 21 Installation Instructions (For User)

1. Download **Eclipse Temurin JDK 21 LTS (Windows x64 `.msi`)** from Adoptium (`https://adoptium.net/`) or run in an elevated PowerShell:
   ```powershell
   winget install EclipseAdoptium.Temurin.21.JDK
   ```
2. During `.msi` installation, ensure **"Add to PATH"** and **"Set JAVA_HOME variable"** are enabled.
3. Open a new terminal window and verify:
   ```powershell
   java -version
   javac -version
   firebase --version
   ```
4. **Impact Assessment:** Missing JDK blocks **Phase 3 Emulator Suite execution** (`DEBT-04`), but does **not** invalidate completed Website-only Phase 2.1 verification.
