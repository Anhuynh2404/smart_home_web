import type { DataProvider, FaceServiceProvider, ProviderMode } from '@/domain/contracts/providers';
import { MockDataProvider } from '@/data/mocks/MockDataProvider';
import { MockFaceServiceProvider } from '@/data/mocks/MockFaceServiceProvider';

export interface ProviderBundle {
  mode: ProviderMode;
  isDemoArtifact: boolean;
  dataProvider: DataProvider | null;
  faceServiceProvider: FaceServiceProvider | null;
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
      unavailableReason:
        'MockDataProvider is strictly disabled in production builds. Configure FirebaseDataProvider in Phase 3.',
    };
  }

  const effectiveMode: ProviderMode =
    requestedMode === 'firebase' ? 'firebase' : isDevOrTest || isDemoBuild ? 'mock' : 'firebase';

  if (effectiveMode === 'mock') {
    return {
      mode: 'mock',
      isDemoArtifact: isDemoBuild,
      dataProvider: new MockDataProvider('normal-online'),
      faceServiceProvider: new MockFaceServiceProvider('normal-online'),
    };
  }

  // Phase 1 has no Firebase production backend configured yet — fail safely instead of falling back to mock
  return {
    mode: 'firebase',
    isDemoArtifact: false,
    dataProvider: null,
    faceServiceProvider: null,
    unavailableReason:
      'FirebaseDataProvider is scheduled for Phase 3. No authorized real backend is configured in this Phase 1 build.',
  };
}
