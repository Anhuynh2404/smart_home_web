import type {
  AccessEventEntity,
  AuditLogEntity,
  AutomationRuleEntity,
  CommandEntity,
  DeviceEntity,
  FaceRequestEntity,
  FaceServiceDiagnostics,
  FaceUserEntity,
  HomeProfile,
  MemberRecord,
  NotificationEntity,
  PowerState,
  SensorEntity,
  SystemDiagnostics,
  SystemEventEntity,
  TelemetryPoint,
  UserProfile,
} from '@/domain/entities';

export type ProviderMode = 'mock' | 'firebase';

export type MockScenarioId =
  | 'normal-online'
  | 'device-offline'
  | 'pi-offline'
  | 'sensor-stale'
  | 'sensor-invalid'
  | 'command-pending'
  | 'command-success'
  | 'command-failed'
  | 'command-timeout'
  | 'recognition-accepted'
  | 'recognition-rejected'
  | 'face-enroll-pending'
  | 'face-enroll-failed'
  | 'door-unknown';

export interface DataProvider {
  readonly mode: ProviderMode;
  readonly isSimulated: boolean;
  getHomeProfile(): Promise<HomeProfile>;
  getCurrentUser(): Promise<{ profile: UserProfile; member: MemberRecord }>;
  getDevices(): Promise<DeviceEntity[]>;
  getDeviceById(deviceId: string): Promise<DeviceEntity | undefined>;
  getSensors(): Promise<SensorEntity[]>;
  getTelemetrySeries(hours: number): Promise<TelemetryPoint[]>;
  getCommands(deviceId?: string): Promise<CommandEntity[]>;
  sendDeviceCommand(input: {
    deviceId: string;
    power: PowerState;
    clientRequestId: string;
  }): Promise<CommandEntity>;
  getSystemDiagnostics(): Promise<SystemDiagnostics>;
  getNotifications(): Promise<NotificationEntity[]>;
  getAutomations(): Promise<AutomationRuleEntity[]>;
  getMembers(): Promise<MemberRecord[]>;
  getAuditLogs(): Promise<AuditLogEntity[]>;
  getSystemEvents(): Promise<SystemEventEntity[]>;
}

export interface FaceServiceProvider {
  readonly isSimulated: boolean;
  getFaceUsers(): Promise<FaceUserEntity[]>;
  getFaceRequests(): Promise<FaceRequestEntity[]>;
  getAccessEvents(): Promise<AccessEventEntity[]>;
  getFaceServiceDiagnostics(): Promise<FaceServiceDiagnostics>;
  requestEnrollment(input: {
    displayName: string;
    consentConfirmed: boolean;
    linkedUid?: string;
  }): Promise<FaceRequestEntity>;
  requestActivation(input: { faceUserId: string; active: boolean }): Promise<FaceRequestEntity>;
  requestDeletion(input: { faceUserId: string; confirmName: string }): Promise<FaceRequestEntity>;
}
