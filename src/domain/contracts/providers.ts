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

/** Provider-independent backend authentication state */
export interface AuthSessionState {
  status: 'loading' | 'authenticated' | 'unauthenticated' | 'error';
  uid: string | null;
  email: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  connected: boolean;
}

/** Provider-independent authentication controller (implemented by FirebaseDataProvider) */
export interface AuthController {
  subscribeAuth(listener: () => void): () => void;
  getAuthState(): AuthSessionState;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
}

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

/** Provider-independent reactive data snapshot consumed by business pages */
export interface AppDataSnapshot {
  nowMs: number;
  home: HomeProfile;
  user: UserProfile;
  member: MemberRecord;
  devices: DeviceEntity[];
  sensors: SensorEntity[];
  telemetrySeries: TelemetryPoint[];
  commands: CommandEntity[];
  diagnostics: SystemDiagnostics;
  notifications: NotificationEntity[];
  automations: AutomationRuleEntity[];
  members: SimulatedMemberView[];
  auditLogs: AuditLogEntity[];
  systemEvents: SystemEventEntity[];
}

/** Provider-independent reactive facial-recognition metadata snapshot */
export interface FaceDataSnapshot {
  faceUsers: FaceUserEntity[];
  faceRequests: FaceRequestEntity[];
  accessEvents: AccessEventEntity[];
  faceService: FaceServiceDiagnostics;
  cooldownActive: boolean;
}

export interface DataProvider {
  readonly mode: ProviderMode;
  readonly isSimulated: boolean;
  subscribe(listener: () => void): () => void;
  getSnapshot(): AppDataSnapshot;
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
  markNotificationRead(notificationId: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  getAutomations(): Promise<AutomationRuleEntity[]>;
  upsertAutomation(
    rule: Omit<AutomationRuleEntity, 'ruleId' | 'createdBy' | 'updatedAt' | 'schemaVersion'> & {
      ruleId?: string;
    },
    actorRole: UserRole
  ): Promise<void>;
  deleteAutomation(ruleId: string, actorRole: UserRole): Promise<void>;
  getMembers(): Promise<MemberRecord[]>;
  upsertMember(input: {
    uid?: string;
    displayName: string;
    email: string;
    role: UserRole;
    actorRole: UserRole;
  }): Promise<void>;
  toggleMemberStatus(uid: string, actorRole: UserRole): Promise<void>;
  updateUserProfile(displayName: string): Promise<void>;
  getAuditLogs(): Promise<AuditLogEntity[]>;
  getSystemEvents(): Promise<SystemEventEntity[]>;
}

export interface FaceServiceProvider {
  readonly isSimulated: boolean;
  subscribe(listener: () => void): () => void;
  getSnapshot(): FaceDataSnapshot;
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

/**
 * Strictly dev/demo-only simulation controller.
 * Null in production builds; never required for normal business operations.
 */
export interface DemoSimulationController {
  getScenario(): SimulationScenario;
  getSimulatedLatencyMs(): number;
  setScenario(scenario: SimulationScenario): void;
  setSimulatedLatency(ms: number): void;
  reset(): void;
  simulateSensorSample(tempC: number, humidityPct: number, motion: 'MOTION' | 'CLEAR'): void;
  triggerSimulatedRecognition(accepted: boolean): AccessEventEntity;
  simulateAutomationRun(ruleId: string, actorRole: UserRole): void;
  sendScenarioCommand(input: {
    deviceId: string;
    power: PowerState;
    clientRequestId: string;
    actorRole: UserRole;
    overrideScenario: SimulationScenario;
  }): CommandEntity;
}
