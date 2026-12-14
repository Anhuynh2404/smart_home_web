import { httpsCallable } from 'firebase/functions';
import type {
  AccessEventEntity,
  FaceRequestEntity,
  FaceServiceDiagnostics,
  FaceUserEntity,
  UserRole,
} from '@/domain/entities';
import type { FaceDataSnapshot, FaceServiceProvider } from '@/domain/contracts/providers';
import type { FirebaseDataProvider } from './FirebaseDataProvider';

export class FirebaseFaceServiceProvider implements FaceServiceProvider {
  readonly isSimulated = false;

  constructor(private readonly dataProvider: FirebaseDataProvider) {}

  subscribe(listener: () => void): () => void {
    return this.dataProvider.subscribeFace(listener);
  }

  getSnapshot(): FaceDataSnapshot {
    return this.dataProvider.getFaceSnapshot();
  }

  async getFaceUsers(): Promise<FaceUserEntity[]> {
    return this.dataProvider.getFaceSnapshot().faceUsers;
  }

  async getFaceRequests(): Promise<FaceRequestEntity[]> {
    return this.dataProvider.getFaceSnapshot().faceRequests;
  }

  async getAccessEvents(): Promise<AccessEventEntity[]> {
    return this.dataProvider.getFaceSnapshot().accessEvents;
  }

  async getFaceServiceDiagnostics(): Promise<FaceServiceDiagnostics> {
    return this.dataProvider.getFaceSnapshot().faceService;
  }

  async requestEnrollment(input: {
    displayName: string;
    consentConfirmed: boolean;
    linkedUid?: string;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity> {
    const fn = httpsCallable<
      { displayName: string; consentConfirmed: boolean; linkedUid?: string },
      { ok: boolean; data: FaceRequestEntity }
    >(this.dataProvider.getFunctionsHandle(), 'requestFaceEnrollment');

    const res = await fn({
      displayName: input.displayName,
      consentConfirmed: input.consentConfirmed,
      ...(input.linkedUid ? { linkedUid: input.linkedUid } : {}),
    });
    return res.data.data;
  }

  async requestActivation(input: {
    faceUserId: string;
    active: boolean;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity> {
    const fn = httpsCallable<
      { faceUserId: string; active: boolean },
      { ok: boolean; data: FaceRequestEntity }
    >(this.dataProvider.getFunctionsHandle(), 'requestFaceActivation');

    const res = await fn({
      faceUserId: input.faceUserId,
      active: input.active,
    });
    return res.data.data;
  }

  async requestDeletion(input: {
    faceUserId: string;
    confirmName: string;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity> {
    const fn = httpsCallable<
      { faceUserId: string; confirmName: string },
      { ok: boolean; data: FaceRequestEntity }
    >(this.dataProvider.getFunctionsHandle(), 'requestFaceDeletion');

    const res = await fn({
      faceUserId: input.faceUserId,
      confirmName: input.confirmName,
    });
    return res.data.data;
  }
}
