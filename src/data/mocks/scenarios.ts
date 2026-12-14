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
  SensorEntity,
  SystemDiagnostics,
  SystemEventEntity,
  TelemetryPoint,
  UserProfile,
} from '@/domain/entities';
import type { MockScenarioId } from '@/domain/contracts/providers';

// Fixed deterministic base timestamp: 2026-12-14T08:00:00.000Z
export const MOCK_NOW_MS = 1797235200000;

export interface MockDataset {
  home: HomeProfile;
  user: UserProfile;
  member: MemberRecord;
  devices: DeviceEntity[];
  sensors: SensorEntity[];
  telemetrySeries: TelemetryPoint[];
  commands: CommandEntity[];
  diagnostics: SystemDiagnostics;
  faceUsers: FaceUserEntity[];
  faceRequests: FaceRequestEntity[];
  accessEvents: AccessEventEntity[];
  notifications: NotificationEntity[];
  automations: AutomationRuleEntity[];
  members: MemberRecord[];
  auditLogs: AuditLogEntity[];
  systemEvents: SystemEventEntity[];
}

export function buildMockDataset(scenario: MockScenarioId = 'normal-online'): MockDataset {
  const now = MOCK_NOW_MS;

  const home: HomeProfile = {
    homeId: 'home-01',
    name: 'Smart Home Lab [SIMULATED]',
    timezone: 'Asia/Ho_Chi_Minh',
    settings: {
      staleSeconds: 30,
      commandTtlMs: 15000,
      ackDeadlineMs: 10000,
      telemetryIntervalS: 10,
    },
    createdAt: now - 86_400_000 * 30,
    schemaVersion: 1,
  };

  const user: UserProfile = {
    uid: 'u_sim_admin',
    displayName: 'Nguyen An (Demo)',
    email: 'admin.demo@smarthome.local',
    locale: 'vi',
    theme: 'system',
    homeId: 'home-01',
    createdAt: now - 86_400_000 * 30,
    schemaVersion: 1,
  };

  const member: MemberRecord = {
    uid: 'u_sim_admin',
    role: 'ADMIN',
    status: 'ACTIVE',
    createdAt: now - 86_400_000 * 30,
    updatedAt: now - 3600_000,
    lastLoginAt: now - 600_000,
    schemaVersion: 1,
  };

  const isDeviceOffline = scenario === 'device-offline';
  const isPiOffline = scenario === 'pi-offline';
  const isSensorStale = scenario === 'sensor-stale';
  const isSensorInvalid = scenario === 'sensor-invalid';

  const lampCommandStatus =
    scenario === 'command-pending'
      ? 'SENT'
      : scenario === 'command-failed'
        ? 'FAILED'
        : scenario === 'command-timeout'
          ? 'TIMEOUT'
          : 'SUCCESS';

  const lampReportedPower =
    scenario === 'command-pending' ||
    scenario === 'command-failed' ||
    scenario === 'command-timeout'
      ? 'OFF'
      : 'ON';

  const devices: DeviceEntity[] = [
    {
      deviceId: 'lamp-01',
      type: 'LAMP',
      name: 'Living Room 12V Lamp',
      nodeId: 'node-esp32c3-01',
      controllable: true,
      hardwareStatus: 'CONFIRMED',
      desiredState: {
        power: 'ON',
        version: 12,
        commandId: '01JABCDEFGHJKMNPQRSTVWXY12',
        updatedAt: now - 8_000,
        requestedBy: 'u_sim_admin',
      },
      reportedState: {
        power: isDeviceOffline ? 'UNKNOWN' : lampReportedPower,
        ackCommandId:
          lampCommandStatus === 'SUCCESS'
            ? '01JABCDEFGHJKMNPQRSTVWXY12'
            : '01JABCDEFGHJKMNPQRSTVWXY11',
        ackVersion: lampCommandStatus === 'SUCCESS' ? 12 : 11,
        feedbackMode: 'OPEN_LOOP',
        reportedAt: isDeviceOffline ? now - 180_000 : now - 5_000,
      },
      connection: isDeviceOffline ? 'OFFLINE' : 'ONLINE',
      ...(lampCommandStatus === 'SENT' ? { pendingCommandId: '01JABCDEFGHJKMNPQRSTVWXY12' } : {}),
      lastSeen: isDeviceOffline ? now - 180_000 : now - 5_000,
      updatedAt: now - 5_000,
      schemaVersion: 1,
    },
    {
      deviceId: 'fan-01',
      type: 'FAN',
      name: 'Living Room 12V Fan',
      nodeId: 'node-esp32c3-01',
      controllable: true,
      hardwareStatus: 'CONFIRMED',
      desiredState: {
        power: 'OFF',
        version: 7,
        commandId: '01JABCDEFGHJKMNPQRSTVWXY07',
        updatedAt: now - 120_000,
        requestedBy: 'u_sim_admin',
      },
      reportedState: {
        power: isDeviceOffline ? 'UNKNOWN' : 'OFF',
        ackCommandId: '01JABCDEFGHJKMNPQRSTVWXY07',
        ackVersion: 7,
        feedbackMode: 'OPEN_LOOP',
        reportedAt: isDeviceOffline ? now - 180_000 : now - 5_000,
      },
      connection: isDeviceOffline ? 'OFFLINE' : 'ONLINE',
      lastSeen: isDeviceOffline ? now - 180_000 : now - 5_000,
      updatedAt: now - 5_000,
      schemaVersion: 1,
    },
    {
      deviceId: 'door-01',
      type: 'DOOR_LOCK',
      name: 'Front Door Lock (Hardware TBD)',
      nodeId: 'node-door-tbd',
      controllable: false,
      hardwareStatus: 'TBD',
      reportedState: {
        lock: 'UNKNOWN',
        position: 'UNKNOWN',
        feedbackMode: 'OPEN_LOOP',
      },
      connection: 'UNKNOWN',
      lastSeen: 0,
      updatedAt: now - 3600_000,
      schemaVersion: 1,
    },
  ];

  const sensorTs = isSensorStale ? now - 95_000 : now - 6_000;
  const sensors: SensorEntity[] = [
    {
      sensorId: 'sensor-temp-01',
      nodeId: 'node-esp32c3-01',
      kind: 'TEMPERATURE',
      model: 'DHT22',
      name: 'Living Room Temperature',
      unit: 'C',
      enabled: true,
      reading: isSensorInvalid
        ? { quality: 'INVALID', measuredAt: sensorTs }
        : { value: 27.6, quality: 'VALID', measuredAt: sensorTs },
      lastSeen: sensorTs,
      updatedAt: sensorTs,
      schemaVersion: 1,
    },
    {
      sensorId: 'sensor-hum-01',
      nodeId: 'node-esp32c3-01',
      kind: 'HUMIDITY',
      model: 'DHT22',
      name: 'Living Room Humidity',
      unit: 'PERCENT',
      enabled: true,
      reading: isSensorInvalid
        ? { quality: 'INVALID', measuredAt: sensorTs }
        : { value: 62.4, quality: 'VALID', measuredAt: sensorTs },
      lastSeen: sensorTs,
      updatedAt: sensorTs,
      schemaVersion: 1,
    },
    {
      sensorId: 'sensor-pir-01',
      nodeId: 'node-esp32c3-01',
      kind: 'MOTION',
      model: 'HC-SR501',
      name: 'Entryway PIR Motion',
      enabled: true,
      reading: {
        state: 'CLEAR',
        quality: isDeviceOffline ? 'UNKNOWN' : 'VALID',
        measuredAt: sensorTs,
      },
      lastSeen: sensorTs,
      updatedAt: sensorTs,
      schemaVersion: 1,
    },
  ];

  const telemetrySeries: TelemetryPoint[] = [
    { ts: now - 3600_000 * 6, temperatureC: 26.2, humidityPct: 66.0 },
    { ts: now - 3600_000 * 5, temperatureC: 26.5, humidityPct: 65.1 },
    { ts: now - 3600_000 * 4, temperatureC: 27.0, humidityPct: 64.2 },
    { ts: now - 3600_000 * 3, temperatureC: 27.8, humidityPct: 62.8 },
    { ts: now - 3600_000 * 2, temperatureC: 28.1, humidityPct: 61.5 },
    { ts: now - 3600_000 * 1, temperatureC: 27.9, humidityPct: 61.9 },
    { ts: now - 60_000 * 5, temperatureC: 27.6, humidityPct: 62.4 },
  ];

  const commands: CommandEntity[] = [
    {
      commandId: '01JABCDEFGHJKMNPQRSTVWXY12',
      deviceId: 'lamp-01',
      action: 'SET_POWER',
      params: { power: 'ON' },
      status: lampCommandStatus,
      ...(lampCommandStatus === 'FAILED' ? { errorCode: 'HW_FAULT' as const } : {}),
      source: 'USER',
      issuedBy: 'u_sim_admin',
      clientRequestId: '6f1c2b1e-4c1c-4e0f-9a7b-3f0e8f2d1a11',
      desiredVersion: 12,
      issuedAt: now - 8_000,
      expiresAt: now + 7_000,
      ackDeadline: now + 2_000,
      sentAt: now - 7_500,
      ...(lampCommandStatus === 'SUCCESS'
        ? { ackedAt: now - 6_900, resultState: { power: 'ON' as const } }
        : {}),
      updatedAt: now - 6_900,
      schemaVersion: 1,
    },
  ];

  const faceService: FaceServiceDiagnostics = {
    state: isPiOffline ? 'STOPPED' : 'RUNNING',
    modelVersion: 'sim-mock-v0 (NOT MEASURED)',
    lastDecisionAt: now - 120_000,
    lastLatencyMs: 410,
    activeUsers: 2,
    updatedAt: isPiOffline ? now - 300_000 : now - 5_000,
    schemaVersion: 1,
  };

  const diagnostics: SystemDiagnostics = {
    gateway: {
      gatewayId: 'gw-pi3b-01',
      status: isPiOffline ? 'OFFLINE' : 'ONLINE',
      lastSeen: isPiOffline ? now - 300_000 : now - 4_000,
      updatedAt: isPiOffline ? now - 300_000 : now - 4_000,
      version: '0.2.0-sim',
      mqttBrokerUp: !isPiOffline,
      cpuTempC: 48.5,
      memUsedMb: 365,
      memTotalMb: 920,
      throttledFlags: '0x0',
      eventQueueDepth: isPiOffline ? 3 : 0,
      schemaVersion: 1,
    },
    faceService,
    nodes: {
      'node-esp32c3-01': {
        nodeId: 'node-esp32c3-01',
        type: 'ESP32C3',
        status: isDeviceOffline ? 'OFFLINE' : 'ONLINE',
        lastSeen: isDeviceOffline ? now - 180_000 : now - 5_000,
        fwVersion: '0.1.0-sim',
        rssiDbm: -59,
        updatedAt: isDeviceOffline ? now - 180_000 : now - 5_000,
        schemaVersion: 1,
      },
    },
  };

  const faceUsers: FaceUserEntity[] = [
    {
      faceUserId: 'fu_01JABCDEFGHJKMNPQRSTVWXY01',
      displayName: 'Nguyen An',
      status: 'ACTIVE',
      linkedUid: 'u_sim_admin',
      sampleCount: 7,
      modelVersion: 'sim-mock-v0',
      consentRecordedAt: now - 86_400_000 * 10,
      consentRecordedBy: 'u_sim_admin',
      enrolledAt: now - 86_400_000 * 10,
      createdAt: now - 86_400_000 * 10,
      updatedAt: now - 86_400_000 * 10,
      schemaVersion: 1,
    },
    {
      faceUserId: 'fu_01JABCDEFGHJKMNPQRSTVWXY02',
      displayName: 'Tran Binh',
      status:
        scenario === 'face-enroll-pending'
          ? 'PENDING_ENROLLMENT'
          : scenario === 'face-enroll-failed'
            ? 'ENROLLMENT_FAILED'
            : 'ACTIVE',
      sampleCount: scenario === 'face-enroll-pending' || scenario === 'face-enroll-failed' ? 0 : 6,
      modelVersion: 'sim-mock-v0',
      consentRecordedAt: now - 600_000,
      consentRecordedBy: 'u_sim_admin',
      createdAt: now - 600_000,
      updatedAt: now - 120_000,
      schemaVersion: 1,
    },
  ];

  const faceRequests: FaceRequestEntity[] = [
    {
      requestId: '01JABCDEFGHJKMNPQRSTVWXY90',
      type: 'ENROLL',
      faceUserId: 'fu_01JABCDEFGHJKMNPQRSTVWXY02',
      status:
        scenario === 'face-enroll-pending'
          ? 'IN_PROGRESS'
          : scenario === 'face-enroll-failed'
            ? 'FAILED'
            : 'COMPLETED',
      ...(scenario === 'face-enroll-failed' ? { failureReason: 'LOW_QUALITY' as const } : {}),
      requestedBy: 'u_sim_admin',
      createdAt: now - 600_000,
      expiresAt: now - 300_000,
      ...(scenario !== 'face-enroll-pending'
        ? { completedAt: now - 450_000, confirmedBy: 'GATEWAY' as const }
        : {}),
      schemaVersion: 1,
    },
  ];

  const isRejected = scenario === 'recognition-rejected';
  const accessEvents: AccessEventEntity[] = [
    {
      eventId: '3f2b8a52-7f2e-4a56-9d0f-1b8d3c4a5e61',
      ts: now - 120_000,
      gatewayId: 'gw-pi3b-01',
      ...(isRejected ? {} : { faceUserId: 'fu_01JABCDEFGHJKMNPQRSTVWXY01' }),
      recognition: isRejected
        ? {
            result: 'REJECTED',
            reason: 'below_threshold',
            score: 0.31,
            margin: 0.04,
            latencyMs: 410,
            modelVersion: 'sim-mock-v0',
          }
        : {
            result: 'ACCEPTED',
            reason: 'ok',
            score: 0.78,
            margin: 0.21,
            latencyMs: 410,
            modelVersion: 'sim-mock-v0',
          },
      authorization: isRejected
        ? { result: 'DENIED', reason: 'RECOGNITION_REJECTED' }
        : { result: 'GRANTED', reason: 'OK' },
      actuator: { result: isRejected ? 'NOT_ATTEMPTED' : 'UNAVAILABLE' },
      doorState: { lock: 'UNKNOWN', position: 'UNKNOWN' },
      schemaVersion: 1,
    },
  ];

  const notifications: NotificationEntity[] = [
    {
      notificationId: '01JABCDEFGHJKMNPQRSTVWXY33',
      type: isRejected ? 'UNKNOWN_PERSON' : 'SYSTEM_WARNING',
      severity: isRejected ? 'WARNING' : 'INFO',
      titleKey: isRejected ? 'notifications.unknownPerson.title' : 'notifications.demoMode.title',
      bodyKey: isRejected ? 'notifications.unknownPerson.body' : 'notifications.demoMode.body',
      createdAt: now - 120_000,
      read: false,
      schemaVersion: 1,
    },
  ];

  const automations: AutomationRuleEntity[] = [
    {
      ruleId: '01JABCDEFGHJKMNPQRSTVWXY22',
      name: 'Fan on when temp > 30°C (Draft)',
      enabled: false,
      trigger: { type: 'TEMPERATURE_ABOVE', sensorId: 'sensor-temp-01', threshold: 30 },
      action: { type: 'DEVICE_COMMAND', deviceId: 'fan-01', power: 'ON' },
      priority: 50,
      cooldownSeconds: 300,
      manualOverrideSeconds: 600,
      offlinePolicy: 'GATEWAY',
      createdBy: 'u_sim_admin',
      updatedAt: now - 3600_000,
      schemaVersion: 1,
    },
  ];

  const members: MemberRecord[] = [
    member,
    {
      uid: 'u_sim_member',
      role: 'MEMBER',
      status: 'ACTIVE',
      invitedBy: 'u_sim_admin',
      createdAt: now - 86_400_000 * 15,
      updatedAt: now - 86_400_000 * 15,
      schemaVersion: 1,
    },
    {
      uid: 'u_sim_viewer',
      role: 'VIEWER',
      status: 'ACTIVE',
      invitedBy: 'u_sim_admin',
      createdAt: now - 86_400_000 * 7,
      updatedAt: now - 86_400_000 * 7,
      schemaVersion: 1,
    },
  ];

  const auditLogs: AuditLogEntity[] = [
    {
      auditId: '01JABCDEFGHJKMNPQRSTVWXY44',
      ts: now - 600_000,
      actorUid: 'u_sim_admin',
      actorRole: 'ADMIN',
      action: 'DEVICE_COMMAND_SENT',
      targetType: 'device',
      targetId: 'lamp-01',
      outcome: 'SUCCESS',
      schemaVersion: 1,
    },
  ];

  const systemEvents: SystemEventEntity[] = [
    {
      eventId: '01JABCDEFGHJKMNPQRSTVWXY55',
      ts: now - 180_000,
      level: 'INFO',
      source: 'WEB',
      category: 'SYSTEM',
      code: 'MOCK_PROVIDER_ACTIVE',
      messageKey: 'events.mockProviderActive',
      schemaVersion: 1,
    },
  ];

  return {
    home,
    user,
    member,
    devices,
    sensors,
    telemetrySeries,
    commands,
    diagnostics,
    faceUsers,
    faceRequests,
    accessEvents,
    notifications,
    automations,
    members,
    auditLogs,
    systemEvents,
  };
}
