import type {
  AppDataSnapshot,
  DataProvider,
  MockScenarioId,
  SimulationScenario,
} from '@/domain/contracts/providers';
import type {
  AuditLogEntity,
  AutomationRuleEntity,
  CommandEntity,
  DeviceEntity,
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
import { MockSimulationEngine } from '@/data/mocks/simulationEngine';

function mapLegacyScenario(scenario: MockScenarioId): SimulationScenario {
  switch (scenario) {
    case 'device-offline':
      return 'ESP32_OFFLINE';
    case 'pi-offline':
      return 'RASPBERRY_PI_OFFLINE';
    case 'sensor-stale':
      return 'SENSOR_STALE';
    case 'sensor-invalid':
      return 'SENSOR_INVALID';
    case 'command-failed':
      return 'COMMAND_FAILURE';
    case 'command-timeout':
      return 'COMMAND_TIMEOUT';
    case 'recognition-rejected':
      return 'UNKNOWN_PERSON';
    case 'face-enroll-failed':
      return 'ENROLLMENT_FAILURE';
    default:
      return 'NORMAL';
  }
}

/**
 * Isolated MockDataProvider implementing the provider-independent DataProvider contract.
 * Backed by MockSimulationEngine so all modules share one reactive state without coupling to the engine.
 */
export class MockDataProvider implements DataProvider {
  public readonly mode = 'mock' as const;
  public readonly isSimulated = true;
  private readonly engine: MockSimulationEngine;

  constructor(engineOrScenario: MockSimulationEngine | MockScenarioId = 'normal-online') {
    this.engine =
      typeof engineOrScenario === 'string'
        ? new MockSimulationEngine(mapLegacyScenario(engineOrScenario))
        : engineOrScenario;
  }

  subscribe(listener: () => void): () => void {
    return this.engine.subscribe(listener);
  }

  getSnapshot(): AppDataSnapshot {
    return this.engine.getSnapshot();
  }

  async getHomeProfile(): Promise<HomeProfile> {
    return structuredClone(this.engine.getSnapshot().home);
  }

  async getCurrentUser(): Promise<{ profile: UserProfile; member: MemberRecord }> {
    const snap = this.engine.getSnapshot();
    return {
      profile: structuredClone(snap.user),
      member: structuredClone(snap.member),
    };
  }

  async getDevices(): Promise<DeviceEntity[]> {
    return structuredClone(this.engine.getSnapshot().devices);
  }

  async getDeviceById(deviceId: string): Promise<DeviceEntity | undefined> {
    const found = this.engine.getSnapshot().devices.find((d) => d.deviceId === deviceId);
    return found ? structuredClone(found) : undefined;
  }

  async getSensors(): Promise<SensorEntity[]> {
    return structuredClone(this.engine.getSnapshot().sensors);
  }

  async getTelemetrySeries(hours: number): Promise<TelemetryPoint[]> {
    const snap = this.engine.getSnapshot();
    const cutoff = snap.nowMs - Math.max(1, hours) * 3600_000;
    return structuredClone(snap.telemetrySeries.filter((pt) => pt.ts >= cutoff));
  }

  async getCommands(deviceId?: string): Promise<CommandEntity[]> {
    const cmds = this.engine.getSnapshot().commands;
    return structuredClone(deviceId ? cmds.filter((c) => c.deviceId === deviceId) : cmds);
  }

  async sendDeviceCommand(input: {
    deviceId: string;
    power: PowerState;
    clientRequestId: string;
    actorRole?: UserRole;
  }): Promise<CommandEntity> {
    return this.engine.sendDeviceCommand(input);
  }

  async getSystemDiagnostics(): Promise<SystemDiagnostics> {
    return structuredClone(this.engine.getSnapshot().diagnostics);
  }

  async getNotifications(): Promise<NotificationEntity[]> {
    return structuredClone(this.engine.getSnapshot().notifications);
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    this.engine.markNotificationRead(notificationId);
  }

  async markAllNotificationsRead(): Promise<void> {
    this.engine.markAllNotificationsRead();
  }

  async getAutomations(): Promise<AutomationRuleEntity[]> {
    return structuredClone(this.engine.getSnapshot().automations);
  }

  async upsertAutomation(
    rule: Omit<AutomationRuleEntity, 'ruleId' | 'createdBy' | 'updatedAt' | 'schemaVersion'> & {
      ruleId?: string;
    },
    actorRole: UserRole
  ): Promise<void> {
    this.engine.upsertAutomation(rule, actorRole);
  }

  async deleteAutomation(ruleId: string, actorRole: UserRole): Promise<void> {
    this.engine.deleteAutomation(ruleId, actorRole);
  }

  async getMembers(): Promise<MemberRecord[]> {
    return structuredClone(this.engine.getSnapshot().members.map((m) => m.member));
  }

  async upsertMember(input: {
    uid?: string;
    displayName: string;
    email: string;
    role: UserRole;
    actorRole: UserRole;
  }): Promise<void> {
    this.engine.upsertSimulatedMember(input);
  }

  async toggleMemberStatus(uid: string, actorRole: UserRole): Promise<void> {
    this.engine.toggleMemberStatus(uid, actorRole);
  }

  async updateUserProfile(displayName: string): Promise<void> {
    this.engine.updateUserProfile(displayName);
  }

  async getAuditLogs(): Promise<AuditLogEntity[]> {
    return structuredClone(this.engine.getSnapshot().auditLogs);
  }

  async getSystemEvents(): Promise<SystemEventEntity[]> {
    return structuredClone(this.engine.getSnapshot().systemEvents);
  }
}
