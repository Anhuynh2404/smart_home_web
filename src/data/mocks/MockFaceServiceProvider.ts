import type { FaceServiceProvider, MockScenarioId } from '@/domain/contracts/providers';
import type {
  AccessEventEntity,
  FaceRequestEntity,
  FaceServiceDiagnostics,
  FaceUserEntity,
} from '@/domain/entities';
import { buildMockDataset, MOCK_NOW_MS, type MockDataset } from '@/data/mocks/scenarios';

/**
 * Simulated FaceServiceProvider for Phase 1 & Phase 2 UI development.
 * Never performs facial recognition, never accesses camera hardware,
 * and never fabricates unsupported FaceService progress callbacks.
 */
export class MockFaceServiceProvider implements FaceServiceProvider {
  public readonly isSimulated = true;
  private dataset: MockDataset;

  constructor(scenario: MockScenarioId = 'normal-online') {
    this.dataset = buildMockDataset(scenario);
  }

  public setScenario(scenario: MockScenarioId): void {
    this.dataset = buildMockDataset(scenario);
  }

  async getFaceUsers(): Promise<FaceUserEntity[]> {
    return structuredClone(this.dataset.faceUsers);
  }

  async getFaceRequests(): Promise<FaceRequestEntity[]> {
    return structuredClone(this.dataset.faceRequests);
  }

  async getAccessEvents(): Promise<AccessEventEntity[]> {
    return structuredClone(this.dataset.accessEvents);
  }

  async getFaceServiceDiagnostics(): Promise<FaceServiceDiagnostics> {
    return structuredClone(this.dataset.diagnostics.faceService);
  }

  async requestEnrollment(input: {
    displayName: string;
    consentConfirmed: boolean;
    linkedUid?: string;
  }): Promise<FaceRequestEntity> {
    if (!input.consentConfirmed) {
      throw new Error('CONSENT_REQUIRED');
    }
    const now = MOCK_NOW_MS;
    const req: FaceRequestEntity = {
      requestId: '01JABCDEFGHJKMNPQRSTVWXY99',
      type: 'ENROLL',
      faceUserId: 'fu_01JABCDEFGHJKMNPQRSTVWXY99',
      status: 'QUEUED',
      requestedBy: this.dataset.user.uid,
      createdAt: now,
      expiresAt: now + 300_000,
      schemaVersion: 1,
    };
    this.dataset.faceRequests.unshift(req);
    return structuredClone(req);
  }

  async requestActivation(input: {
    faceUserId: string;
    active: boolean;
  }): Promise<FaceRequestEntity> {
    const now = MOCK_NOW_MS;
    const req: FaceRequestEntity = {
      requestId: '01JABCDEFGHJKMNPQRSTVWXY98',
      type: 'SET_ACTIVE',
      faceUserId: input.faceUserId,
      active: input.active,
      status: 'QUEUED',
      requestedBy: this.dataset.user.uid,
      createdAt: now,
      expiresAt: now + 300_000,
      schemaVersion: 1,
    };
    this.dataset.faceRequests.unshift(req);
    return structuredClone(req);
  }

  async requestDeletion(input: {
    faceUserId: string;
    confirmName: string;
  }): Promise<FaceRequestEntity> {
    const user = this.dataset.faceUsers.find((u) => u.faceUserId === input.faceUserId);
    if (!user || user.displayName !== input.confirmName) {
      throw new Error('INVALID_ARGUMENT');
    }
    const now = MOCK_NOW_MS;
    const req: FaceRequestEntity = {
      requestId: '01JABCDEFGHJKMNPQRSTVWXY97',
      type: 'DELETE',
      faceUserId: input.faceUserId,
      status: 'QUEUED',
      requestedBy: this.dataset.user.uid,
      createdAt: now,
      expiresAt: now + 300_000,
      schemaVersion: 1,
    };
    this.dataset.faceRequests.unshift(req);
    return structuredClone(req);
  }
}
