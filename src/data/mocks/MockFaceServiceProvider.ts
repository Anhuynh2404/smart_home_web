import type {
  FaceDataSnapshot,
  FaceServiceProvider,
  MockScenarioId,
} from '@/domain/contracts/providers';
import type {
  AccessEventEntity,
  FaceRequestEntity,
  FaceServiceDiagnostics,
  FaceUserEntity,
  UserRole,
} from '@/domain/entities';
import { MockSimulationEngine } from '@/data/mocks/simulationEngine';

/**
 * Isolated MockFaceServiceProvider implementing the provider-independent FaceServiceProvider contract.
 * Never accesses camera hardware, never processes facial images, never fabricates pose callbacks.
 */
export class MockFaceServiceProvider implements FaceServiceProvider {
  public readonly isSimulated = true;
  private readonly engine: MockSimulationEngine;
  private cachedSnapshot: FaceDataSnapshot | null = null;
  private cachedRef: unknown = null;

  constructor(engineOrScenario: MockSimulationEngine | MockScenarioId = 'normal-online') {
    this.engine =
      typeof engineOrScenario === 'string'
        ? new MockSimulationEngine(
            engineOrScenario === 'face-enroll-failed' ? 'ENROLLMENT_FAILURE' : 'NORMAL'
          )
        : engineOrScenario;
  }

  subscribe(listener: () => void): () => void {
    return this.engine.subscribe(listener);
  }

  getSnapshot(): FaceDataSnapshot {
    const snap = this.engine.getSnapshot();
    if (this.cachedRef !== snap || !this.cachedSnapshot) {
      this.cachedRef = snap;
      this.cachedSnapshot = {
        faceUsers: snap.faceUsers,
        faceRequests: snap.faceRequests,
        accessEvents: snap.accessEvents,
        faceService: snap.diagnostics.faceService,
        cooldownActive: snap.cooldownActive,
      };
    }
    return this.cachedSnapshot;
  }

  async getFaceUsers(): Promise<FaceUserEntity[]> {
    return structuredClone(this.engine.getSnapshot().faceUsers);
  }

  async getFaceRequests(): Promise<FaceRequestEntity[]> {
    return structuredClone(this.engine.getSnapshot().faceRequests);
  }

  async getAccessEvents(): Promise<AccessEventEntity[]> {
    return structuredClone(this.engine.getSnapshot().accessEvents);
  }

  async getFaceServiceDiagnostics(): Promise<FaceServiceDiagnostics> {
    return structuredClone(this.engine.getSnapshot().diagnostics.faceService);
  }

  async requestEnrollment(input: {
    displayName: string;
    consentConfirmed: boolean;
    linkedUid?: string;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity> {
    return this.engine.requestFaceEnrollment(input);
  }

  async requestActivation(input: {
    faceUserId: string;
    active: boolean;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity> {
    return this.engine.requestFaceActivation(input);
  }

  async requestDeletion(input: {
    faceUserId: string;
    confirmName: string;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity> {
    return this.engine.requestFaceDeletion(input);
  }
}
