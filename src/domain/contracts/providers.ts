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
  UserRole,
} from '@/domain/entities';

export type ProviderMode = 'mock' | 'firebase';

/** Phase 1 legacy scenario IDs (preserved for backward compatibility) */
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

/** Phase 2 development simulation scenario identifiers (dev-only, not production enums) */
export type SimulationScenario =
  | 'NORMAL'
  | 'ESP32_OFFLINE'
  | 'RASPBERRY_PI_OFFLINE'
  | 'MQTT_DISCONNECTED'
  | 'FACE_SERVICE_UNAVAILABLE'
  | 'SENSOR_STALE'
  | 'SENSOR_INVALID'
  | 'COMMAND_SUCCESS'
  | 'COMMAND_FAILURE'
  | 'COMMAND_TIMEOUT'
  | 'LATE_ACK'
  | 'DUPLICATE_ACK'
  | 'OUT_OF_ORDER_ACK'
  | 'UNKNOWN_PERSON'
  | 'ENROLLMENT_FAILURE';

export interface SimulatedMemberView {
  member: MemberRecord;
  displayName: string;
  email: string;
}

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
    actorRole?: UserRole;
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
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity>;
  requestActivation(input: {
    faceUserId: string;
    active: boolean;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity>;
  requestDeletion(input: {
    faceUserId: string;
    confirmName: string;
    actorRole?: UserRole;
  }): Promise<FaceRequestEntity>;
}
