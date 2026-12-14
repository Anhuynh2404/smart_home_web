import type {
  AuthController,
  DataProvider,
  DemoSimulationController,
  FaceServiceProvider,
  ProviderMode,
} from '@/domain/contracts/providers';
import { MockDataProvider } from '@/data/mocks/MockDataProvider';
import { MockFaceServiceProvider } from '@/data/mocks/MockFaceServiceProvider';
import { sharedSimulationEngine } from '@/data/mocks/simulationEngine';
import {
  getFirebaseClientHandles,
  resolveFirebaseRuntimeConfig,
} from '@/data/providers/firebase/firebaseApp';
import { FirebaseDataProvider } from '@/data/providers/firebase/FirebaseDataProvider';
import { FirebaseFaceServiceProvider } from '@/data/providers/firebase/FirebaseFaceServiceProvider';

export interface ProviderBundle {
  mode: ProviderMode;
  isDemoArtifact: boolean;
  isEmulatorMode?: boolean;
  dataProvider: DataProvider | null;
  faceServiceProvider: FaceServiceProvider | null;
  /** Strictly dev/demo-only controller; always null in Firebase & production builds. */
  demoController: DemoSimulationController | null;
  /** Provider-independent auth controller; null in mock mode. */
  authController?: AuthController | null;
  unavailableReason?: string;
}

/**
 * Resolves the active data provider cleanly (ADR-019, ADR-021).
 * Security guard (SYS-CON-007, WEB-FR-030):
 * - In production builds without an explicit demo artifact flag, mock mode MUST NEVER activate silently.
 * - In Firebase Emulator mode, failure to configure MUST fail safely and NEVER fall back to Mock.
 */
export function createProviderBundle(
  requestedMode: string | undefined = import.meta.env.VITE_DATA_PROVIDER,
  buildMode: string = typeof __BUILD_MODE__ !== 'undefined' ? __BUILD_MODE__ : 'development',
  envOverride?: Record<string, string | undefined>
): ProviderBundle {
  const isDemoBuild = buildMode === 'demo';
  const isDevOrTest = buildMode === 'development' || buildMode === 'test';

  if (requestedMode === 'mock' && buildMode === 'production') {
    return {
      mode: 'firebase',
      isDemoArtifact: false,
      isEmulatorMode: false,
      dataProvider: null,
      faceServiceProvider: null,
      demoController: null,
      authController: null,
      unavailableReason:
        'MockDataProvider is strictly disabled in production builds. Configure authorized Firebase backend.',
    };
  }

  const effectiveMode: ProviderMode =
    requestedMode === 'firebase' ? 'firebase' : isDevOrTest || isDemoBuild ? 'mock' : 'firebase';

  if (effectiveMode === 'mock') {
    const demoController: DemoSimulationController = {
      getScenario: () => sharedSimulationEngine.getSnapshot().scenario,
      getSimulatedLatencyMs: () => sharedSimulationEngine.getSnapshot().simulatedLatencyMs,
      setScenario: (sc) => sharedSimulationEngine.setScenario(sc),
      setSimulatedLatency: (ms) => sharedSimulationEngine.setSimulatedLatency(ms),
      reset: () => sharedSimulationEngine.reset(),
      simulateSensorSample: (t, h, m) => sharedSimulationEngine.simulateSensorSample(t, h, m),
      triggerSimulatedRecognition: (acc) => sharedSimulationEngine.triggerSimulatedRecognition(acc),
      simulateAutomationRun: (id, role) => sharedSimulationEngine.simulateAutomationRun(id, role),
      sendScenarioCommand: (input) => sharedSimulationEngine.sendDeviceCommand(input),
    };

    return {
      mode: 'mock',
      isDemoArtifact: isDemoBuild,
      isEmulatorMode: false,
      dataProvider: new MockDataProvider(sharedSimulationEngine),
      faceServiceProvider: new MockFaceServiceProvider(sharedSimulationEngine),
      demoController,
      authController: null,
    };
  }

  // Firebase mode (Phase 3: strictly Local Emulator Suite only)
  const resolved = resolveFirebaseRuntimeConfig(
    envOverride ?? (import.meta.env as Record<string, string | undefined>),
    buildMode
  );

  if (!resolved.ok) {
    return {
      mode: 'firebase',
      isDemoArtifact: false,
      isEmulatorMode: false,
      dataProvider: null,
      faceServiceProvider: null,
      demoController: null,
      authController: null,
      unavailableReason: resolved.reason,
    };
  }

  const handles = getFirebaseClientHandles(resolved.config);
  const firebaseProvider = new FirebaseDataProvider(handles);
  const faceServiceProvider = new FirebaseFaceServiceProvider(firebaseProvider);

  return {
    mode: 'firebase',
    isDemoArtifact: false,
    isEmulatorMode: resolved.config.useEmulators,
    dataProvider: firebaseProvider,
    faceServiceProvider,
    demoController: null,
    authController: firebaseProvider,
  };
}
