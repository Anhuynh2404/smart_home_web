import type {
  DataProvider,
  DemoSimulationController,
  FaceServiceProvider,
  ProviderMode,
} from '@/domain/contracts/providers';
import { MockDataProvider } from '@/data/mocks/MockDataProvider';
import { MockFaceServiceProvider } from '@/data/mocks/MockFaceServiceProvider';
import { sharedSimulationEngine } from '@/data/mocks/simulationEngine';

export interface ProviderBundle {
  mode: ProviderMode;
  isDemoArtifact: boolean;
  dataProvider: DataProvider | null;
  faceServiceProvider: FaceServiceProvider | null;
  /** Strictly dev/demo-only controller; always null in production builds. */
  demoController: DemoSimulationController | null;
  unavailableReason?: string;
}

/**
 * Resolves the active data provider cleanly.
 * Security guard (SYS-CON-007, WEB-FR-030): In production builds without an explicit
 * demo artifact flag, mock mode MUST NEVER activate silently.
 */
export function createProviderBundle(
  requestedMode: string | undefined = import.meta.env.VITE_DATA_PROVIDER,
  buildMode: string = typeof __BUILD_MODE__ !== 'undefined' ? __BUILD_MODE__ : 'development'
): ProviderBundle {
  const isDemoBuild = buildMode === 'demo';
  const isDevOrTest = buildMode === 'development' || buildMode === 'test';

  if (requestedMode === 'mock' && buildMode === 'production') {
    return {
      mode: 'firebase',
      isDemoArtifact: false,
      dataProvider: null,
      faceServiceProvider: null,
      demoController: null,
      unavailableReason:
        'MockDataProvider is strictly disabled in production builds. Configure FirebaseDataProvider in Phase 3.',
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
      dataProvider: new MockDataProvider(sharedSimulationEngine),
      faceServiceProvider: new MockFaceServiceProvider(sharedSimulationEngine),
      demoController,
    };
  }

  // Phase 1–2.1 have no Firebase production backend configured yet — fail safely
  return {
    mode: 'firebase',
    isDemoArtifact: false,
    dataProvider: null,
    faceServiceProvider: null,
    demoController: null,
    unavailableReason:
      'FirebaseDataProvider is scheduled for Phase 3. No authorized real backend is configured in this build.',
  };
}
