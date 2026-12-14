import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';

export interface FirebaseRuntimeConfig {
  useEmulators: boolean;
  projectId: string;
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  authEmulatorHost: string;
  databaseEmulatorHost: string;
  functionsEmulatorHost: string;
  functionsRegion: string;
}

export interface FirebaseClientHandles {
  app: FirebaseApp;
  auth: Auth;
  database: Database;
  functions: Functions;
  config: FirebaseRuntimeConfig;
}

function parseHostPort(
  hostPort: string,
  defaultHost: string,
  defaultPort: number
): [string, number] {
  const cleaned = hostPort.replace(/^https?:\/\//, '').trim();
  const [host, portStr] = cleaned.split(':');
  const port = Number(portStr);
  return [host || defaultHost, Number.isFinite(port) && port > 0 ? port : defaultPort];
}

function isLocalHost(host: string): boolean {
  return host === '127.0.0.1' || host === 'localhost';
}

export function resolveFirebaseRuntimeConfig(
  env: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>,
  buildMode: string = typeof __BUILD_MODE__ !== 'undefined' ? __BUILD_MODE__ : 'development'
): { ok: true; config: FirebaseRuntimeConfig } | { ok: false; reason: string } {
  const useEmulators = env.VITE_FIREBASE_USE_EMULATORS === 'true';
  const projectId = (env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const apiKey = (env.VITE_FIREBASE_API_KEY || 'demo-emulator-api-key').trim();
  const authDomain = (
    env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId || 'demo-smart-home-iot'}.firebaseapp.com`
  ).trim();
  const authEmulatorHost = (env.VITE_FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099').trim();
  const databaseEmulatorHost = (
    env.VITE_FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000'
  ).trim();
  const functionsEmulatorHost = (
    env.VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST || '127.0.0.1:5001'
  ).trim();
  const functionsRegion = (env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1').trim();
  const databaseURL = (
    env.VITE_FIREBASE_DATABASE_URL ||
    `http://${databaseEmulatorHost}?ns=${projectId || 'demo-smart-home-iot'}-default-rtdb`
  ).trim();

  // ADR-019: Production builds must never bind to local emulator endpoints
  if (buildMode === 'production' && useEmulators) {
    return {
      ok: false,
      reason:
        'Local Firebase Emulator endpoints are strictly forbidden in production builds (ADR-019).',
    };
  }

  // ADR-002: Phase 3 authorizes Local Emulator Suite ONLY (no cloud deployment / Blaze)
  if (!useEmulators) {
    return {
      ok: false,
      reason:
        'Cloud Firebase backends are disabled in Phase 3 (ADR-002). Set VITE_FIREBASE_USE_EMULATORS=true to run against Local Emulator Suite.',
    };
  }

  if (projectId !== 'demo-smart-home-iot') {
    return {
      ok: false,
      reason: `Refusing Firebase Emulator connection for project "${projectId || '(empty)'}". Only "demo-smart-home-iot" is authorized in Phase 3.`,
    };
  }

  const [authHost] = parseHostPort(authEmulatorHost, '127.0.0.1', 9099);
  const [dbHost] = parseHostPort(databaseEmulatorHost, '127.0.0.1', 9000);
  const [fnHost] = parseHostPort(functionsEmulatorHost, '127.0.0.1', 5001);

  if (!isLocalHost(authHost) || !isLocalHost(dbHost) || !isLocalHost(fnHost)) {
    return {
      ok: false,
      reason: 'All Firebase Emulator endpoints must bind to localhost or 127.0.0.1 (ADR-019).',
    };
  }

  return {
    ok: true,
    config: {
      useEmulators,
      projectId,
      apiKey,
      authDomain,
      databaseURL,
      authEmulatorHost,
      databaseEmulatorHost,
      functionsEmulatorHost,
      functionsRegion,
    },
  };
}

let cachedHandles: FirebaseClientHandles | null = null;

export function getFirebaseClientHandles(config: FirebaseRuntimeConfig): FirebaseClientHandles {
  if (cachedHandles) return cachedHandles;

  const existing = getApps().find((a) => a.name === 'smarthome-emulator');
  const app =
    existing ??
    initializeApp(
      {
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        databaseURL: config.databaseURL,
      },
      'smarthome-emulator'
    );

  const auth = getAuth(app);
  const database = getDatabase(app);
  const functions = getFunctions(app, config.functionsRegion);

  if (config.useEmulators) {
    const [authHost, authPort] = parseHostPort(config.authEmulatorHost, '127.0.0.1', 9099);
    const [dbHost, dbPort] = parseHostPort(config.databaseEmulatorHost, '127.0.0.1', 9000);
    const [fnHost, fnPort] = parseHostPort(config.functionsEmulatorHost, '127.0.0.1', 5001);

    connectAuthEmulator(auth, `http://${authHost}:${authPort}`, { disableWarnings: true });
    connectDatabaseEmulator(database, dbHost, dbPort);
    connectFunctionsEmulator(functions, fnHost, fnPort);
  }

  cachedHandles = { app, auth, database, functions, config };
  return cachedHandles;
}
