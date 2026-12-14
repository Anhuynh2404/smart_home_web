export type SchemaVersion = 1;

export type Locale = 'vi' | 'en';
export type ThemePreference = 'light' | 'dark' | 'system';
export type UserRole = 'ADMIN' | 'MEMBER' | 'VIEWER';
export type MemberStatus = 'ACTIVE' | 'DISABLED' | 'INVITED';
export type ConnectionStatus = 'ONLINE' | 'OFFLINE' | 'UNKNOWN';
export type PowerState = 'ON' | 'OFF';
export type ReportedPowerState = 'ON' | 'OFF' | 'UNKNOWN';
export type LockState = 'LOCKED' | 'UNLOCKED' | 'UNKNOWN';
export type DoorPosition = 'CLOSED' | 'OPEN' | 'UNKNOWN';
export type FeedbackMode = 'OPEN_LOOP' | 'LOAD_SENSE';
export type SensorKind = 'TEMPERATURE' | 'HUMIDITY' | 'MOTION';
export type SensorModel = 'DHT22' | 'HC-SR501';
export type SensorUnit = 'C' | 'PERCENT';
export type ReadingQuality = 'VALID' | 'INVALID' | 'UNKNOWN';
export type MotionState = 'MOTION' | 'CLEAR';
export type DeviceType = 'LAMP' | 'FAN' | 'DOOR_LOCK';
export type HardwareStatus = 'CONFIRMED' | 'TBD';
export type CommandAction = 'SET_POWER';
export type CommandStatus = 'PENDING' | 'SENT' | 'SUCCESS' | 'FAILED' | 'TIMEOUT' | 'EXPIRED';
export type CommandErrorCode =
  | 'DEVICE_BUSY'
  | 'INVALID_PARAMS'
  | 'HW_FAULT'
  | 'UNSUPPORTED'
  | 'SUPERSEDED'
  | 'CANCELLED'
  | 'DEVICE_OFFLINE'
  | 'REJECTED_BY_DEVICE'
  | 'EXPIRED_AT_NODE';
export type CommandSource = 'USER' | 'AUTOMATION';
export type FaceServiceState = 'RUNNING' | 'STOPPED' | 'ERROR' | 'UNKNOWN';
export type FaceUserStatus =
  | 'PENDING_ENROLLMENT'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'PENDING_DELETION'
  | 'ENROLLMENT_FAILED';
export type FaceRequestType = 'ENROLL' | 'SET_ACTIVE' | 'DELETE';
export type FaceRequestStatus =
  | 'QUEUED'
  | 'AWAITING_SUBJECT'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED';
export type FaceFailureReason =
  | 'LOW_QUALITY'
  | 'DUPLICATE_SUSPECTED'
  | 'CAPACITY'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'FACESERVICE_UNAVAILABLE'
  | 'VERIFY_FAILED';
export type RecognitionResult = 'ACCEPTED' | 'REJECTED';
export type RecognitionReason =
  | 'ok'
  | 'below_threshold'
  | 'low_margin'
  | 'inactive'
  | 'expired'
  | 'low_quality'
  | 'cooldown';
export type AuthorizationResult = 'GRANTED' | 'DENIED' | 'NOT_EVALUATED';
export type AuthorizationReason =
  | 'OK'
  | 'USER_INACTIVE'
  | 'RECOGNITION_REJECTED'
  | 'CONTROLLER_DISABLED'
  | 'FAIL_CLOSED';
export type ActuatorResult =
  | 'NOT_ATTEMPTED'
  | 'COMMANDED'
  | 'ACKED'
  | 'FAILED'
  | 'TIMEOUT'
  | 'UNAVAILABLE';
export type NotificationSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type NotificationType =
  | 'SECURITY_ALERT'
  | 'UNKNOWN_PERSON'
  | 'DEVICE_OFFLINE'
  | 'GATEWAY_OFFLINE'
  | 'COMMAND_FAILED'
  | 'FACE_REQUEST_RESULT'
  | 'SYSTEM_WARNING';
export type SystemEventLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'SECURITY';
export type SystemEventSource = 'FUNCTION' | 'GATEWAY' | 'NODE' | 'WEB';
export type SystemEventCategory =
  | 'CONNECTION'
  | 'COMMAND'
  | 'FACE'
  | 'ACCESS'
  | 'AUTOMATION'
  | 'SYSTEM';

export type UiStatusBadgeValue =
  | 'ONLINE'
  | 'OFFLINE'
  | 'ON'
  | 'OFF'
  | 'UNKNOWN'
  | 'PENDING'
  | 'SENT'
  | 'SUCCESS'
  | 'FAILED'
  | 'TIMEOUT'
  | 'EXPIRED'
  | 'STALE'
  | 'WARNING'
  | 'SYNCED'
  | 'RUNNING'
  | 'STOPPED'
  | 'ERROR';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  locale: Locale;
  theme: ThemePreference;
  homeId: string;
  createdAt: number;
  schemaVersion: SchemaVersion;
}

export interface HomeSettings {
  staleSeconds: number;
  commandTtlMs: number;
  ackDeadlineMs: number;
  telemetryIntervalS: number;
}

export interface HomeProfile {
  homeId: string;
  name: string;
  timezone: string;
  settings: HomeSettings;
  createdAt: number;
  schemaVersion: SchemaVersion;
}

export interface MemberRecord {
  uid: string;
  role: UserRole;
  status: MemberStatus;
  invitedBy?: string;
  createdAt: number;
  updatedAt: number;
  lastLoginAt?: number;
  schemaVersion: SchemaVersion;
}

export interface GatewayDiagnostics {
  gatewayId: string;
  status: ConnectionStatus;
  lastSeen: number;
  updatedAt: number;
  version?: string;
  mqttBrokerUp?: boolean;
  cpuTempC?: number;
  memUsedMb?: number;
  memTotalMb?: number;
  throttledFlags?: string;
  eventQueueDepth?: number;
  schemaVersion: SchemaVersion;
}

export interface FaceServiceDiagnostics {
  state: FaceServiceState;
  modelVersion?: string;
  lastDecisionAt?: number;
  lastLatencyMs?: number;
  activeUsers?: number;
  updatedAt: number;
  schemaVersion: SchemaVersion;
}

export interface NodeDiagnostics {
  nodeId: string;
  type: 'ESP32C3';
  status: ConnectionStatus;
  lastSeen: number;
  fwVersion?: string;
  rssiDbm?: number;
  updatedAt: number;
  schemaVersion: SchemaVersion;
}

export interface SystemDiagnostics {
  gateway: GatewayDiagnostics;
  faceService: FaceServiceDiagnostics;
  nodes: Record<string, NodeDiagnostics>;
}

export interface SensorReading {
  value?: number;
  state?: MotionState;
  quality: ReadingQuality;
  measuredAt?: number;
}

export interface SensorEntity {
  sensorId: string;
  nodeId: string;
  kind: SensorKind;
  model: SensorModel;
  name: string;
  unit?: SensorUnit;
  enabled: boolean;
  reading: SensorReading;
  lastSeen: number;
  updatedAt: number;
  schemaVersion: SchemaVersion;
}

export interface DeviceDesiredState {
  power?: PowerState;
  version?: number;
  commandId?: string;
  updatedAt?: number;
  requestedBy?: string;
}

export interface DeviceReportedState {
  power?: ReportedPowerState;
  lock?: LockState;
  position?: DoorPosition;
  ackCommandId?: string;
  ackVersion?: number;
  feedbackMode: FeedbackMode;
  reportedAt?: number;
}

export interface DeviceEntity {
  deviceId: string;
  type: DeviceType;
  name: string;
  nodeId: string;
  controllable: boolean;
  hardwareStatus: HardwareStatus;
  desiredState?: DeviceDesiredState;
  reportedState: DeviceReportedState;
  connection: ConnectionStatus;
  pendingCommandId?: string;
  lastSeen: number;
  updatedAt: number;
  schemaVersion: SchemaVersion;
}

export interface CommandEntity {
  commandId: string;
  deviceId: string;
  action: CommandAction;
  params: { power: PowerState };
  status: CommandStatus;
  errorCode?: CommandErrorCode;
  source: CommandSource;
  issuedBy: string;
  clientRequestId?: string;
  desiredVersion: number;
  issuedAt: number;
  expiresAt: number;
  ackDeadline: number;
  sentAt?: number;
  ackedAt?: number;
  resultState?: { power: PowerState };
  updatedAt: number;
  schemaVersion: SchemaVersion;
}

export interface FaceUserEntity {
  faceUserId: string;
  displayName: string;
  status: FaceUserStatus;
  linkedUid?: string;
  sampleCount?: number;
  modelVersion?: string;
  consentRecordedAt: number;
  consentRecordedBy: string;
  enrolledAt?: number;
  pendingRequestId?: string;
  createdAt: number;
  updatedAt: number;
  schemaVersion: SchemaVersion;
}

export interface FaceRequestEntity {
  requestId: string;
  type: FaceRequestType;
  faceUserId: string;
  active?: boolean;
  status: FaceRequestStatus;
  progress?: {
    step?: 'LOOK_STRAIGHT' | 'TURN_LEFT' | 'TURN_RIGHT' | 'LOOK_UP' | 'LOOK_DOWN';
    collected?: number;
    target?: number;
  };
  failureReason?: FaceFailureReason;
  requestedBy: string;
  createdAt: number;
  expiresAt: number;
  completedAt?: number;
  confirmedBy?: 'GATEWAY';
  schemaVersion: SchemaVersion;
}

export interface AccessEventEntity {
  eventId: string;
  ts: number;
  gatewayId: string;
  faceUserId?: string;
  recognition: {
    result: RecognitionResult;
    reason: RecognitionReason;
    score?: number;
    margin?: number;
    latencyMs?: number;
    modelVersion?: string;
  };
  authorization: {
    result: AuthorizationResult;
    reason: AuthorizationReason;
  };
  actuator: {
    result: ActuatorResult;
    updatedAt?: number;
  };
  doorState: {
    lock: LockState;
    position: DoorPosition;
    observedAt?: number;
  };
  schemaVersion: SchemaVersion;
}

export interface AutomationRuleEntity {
  ruleId: string;
  name: string;
  enabled: boolean;
  trigger: {
    type: 'TEMPERATURE_ABOVE' | 'MOTION_DETECTED' | 'SCHEDULE';
    sensorId?: string;
    threshold?: number;
    cron?: string;
  };
  action: {
    type: 'DEVICE_COMMAND' | 'NOTIFY';
    deviceId?: string;
    power?: PowerState;
    notifyTitleKey?: string;
    notifySeverity?: NotificationSeverity;
  };
  priority: number;
  cooldownSeconds: number;
  manualOverrideSeconds: number;
  offlinePolicy: 'GATEWAY' | 'CLOUD_ONLY';
  lastRunAt?: number;
  lastResult?: 'SUCCESS' | 'FAILED' | 'SKIPPED_COOLDOWN' | 'SKIPPED_OVERRIDE' | 'SKIPPED_OFFLINE';
  createdBy: string;
  updatedAt: number;
  schemaVersion: SchemaVersion;
}

export interface NotificationEntity {
  notificationId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  titleKey: string;
  bodyKey: string;
  params?: Record<string, string | number | boolean>;
  refType?: string;
  refId?: string;
  createdAt: number;
  read: boolean;
  readAt?: number;
  schemaVersion: SchemaVersion;
}

export interface AuditLogEntity {
  auditId: string;
  ts: number;
  actorUid: string;
  actorRole: UserRole | 'GATEWAY' | 'SYSTEM';
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'SUCCESS' | 'DENIED' | 'FAILED';
  requestId?: string;
  details?: Record<string, string | number | boolean>;
  schemaVersion: SchemaVersion;
}

export interface SystemEventEntity {
  eventId: string;
  ts: number;
  level: SystemEventLevel;
  source: SystemEventSource;
  category: SystemEventCategory;
  code: string;
  messageKey: string;
  params?: Record<string, string | number | boolean>;
  schemaVersion: SchemaVersion;
}

export interface TelemetryPoint {
  ts: number;
  temperatureC?: number;
  humidityPct?: number;
}
