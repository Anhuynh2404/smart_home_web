import type { DataProvider, MockScenarioId } from '@/domain/contracts/providers';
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
} from '@/domain/entities';
import { buildMockDataset, MOCK_NOW_MS, type MockDataset } from '@/data/mocks/scenarios';

/**
 * Isolated MockDataProvider for Phase 1 & Phase 2 development.
 * Strictly prohibited in production builds (enforced by vite.config.ts & providerFactory.ts).
 */
export class MockDataProvider implements DataProvider {
  public readonly mode = 'mock' as const;
  public readonly isSimulated = true;
  private dataset: MockDataset;

  constructor(scenario: MockScenarioId = 'normal-online') {
    this.dataset = buildMockDataset(scenario);
  }

  public setScenario(scenario: MockScenarioId): void {
    this.dataset = buildMockDataset(scenario);
  }

  async getHomeProfile(): Promise<HomeProfile> {
    return structuredClone(this.dataset.home);
  }

  async getCurrentUser(): Promise<{ profile: UserProfile; member: MemberRecord }> {
    return {
      profile: structuredClone(this.dataset.user),
      member: structuredClone(this.dataset.member),
    };
  }

  async getDevices(): Promise<DeviceEntity[]> {
    return structuredClone(this.dataset.devices);
  }

  async getDeviceById(deviceId: string): Promise<DeviceEntity | undefined> {
    const found = this.dataset.devices.find((d) => d.deviceId === deviceId);
    return found ? structuredClone(found) : undefined;
  }

  async getSensors(): Promise<SensorEntity[]> {
    return structuredClone(this.dataset.sensors);
  }

  async getTelemetrySeries(hours: number): Promise<TelemetryPoint[]> {
    const cutoff = MOCK_NOW_MS - Math.max(1, hours) * 3600_000;
    return structuredClone(this.dataset.telemetrySeries.filter((pt) => pt.ts >= cutoff));
  }

  async getCommands(deviceId?: string): Promise<CommandEntity[]> {
    const list = deviceId
      ? this.dataset.commands.filter((c) => c.deviceId === deviceId)
      : this.dataset.commands;
    return structuredClone(list);
  }

  async sendDeviceCommand(input: {
    deviceId: string;
    power: PowerState;
    clientRequestId: string;
  }): Promise<CommandEntity> {
    const device = this.dataset.devices.find((d) => d.deviceId === input.deviceId);
    if (!device) {
      throw new Error('DEVICE_NOT_FOUND');
    }
    if (device.type === 'DOOR_LOCK' || !device.controllable) {
      throw new Error('ACTION_FORBIDDEN_MVP');
    }
    if (device.connection !== 'ONLINE') {
      throw new Error('DEVICE_OFFLINE');
    }

    const nextVersion = (device.desiredState?.version ?? 0) + 1;
    const now = MOCK_NOW_MS;
    const commandId = `01JABCDEFGHJKMNPQRSTV${String(nextVersion).padStart(5, '0')}`;
    const cmd: CommandEntity = {
      commandId,
      deviceId: input.deviceId,
      action: 'SET_POWER',
      params: { power: input.power },
      status: 'PENDING',
      source: 'USER',
      issuedBy: this.dataset.user.uid,
      clientRequestId: input.clientRequestId,
      desiredVersion: nextVersion,
      issuedAt: now,
      expiresAt: now + this.dataset.home.settings.commandTtlMs,
      ackDeadline: now + this.dataset.home.settings.ackDeadlineMs,
      updatedAt: now,
      schemaVersion: 1,
    };

    device.desiredState = {
      power: input.power,
      version: nextVersion,
      commandId,
      updatedAt: now,
      requestedBy: this.dataset.user.uid,
    };
    device.pendingCommandId = commandId;
    this.dataset.commands.unshift(cmd);
    return structuredClone(cmd);
  }

  async getSystemDiagnostics(): Promise<SystemDiagnostics> {
    return structuredClone(this.dataset.diagnostics);
  }

  async getNotifications(): Promise<NotificationEntity[]> {
    return structuredClone(this.dataset.notifications);
  }

  async getAutomations(): Promise<AutomationRuleEntity[]> {
    return structuredClone(this.dataset.automations);
  }

  async getMembers(): Promise<MemberRecord[]> {
    return structuredClone(this.dataset.members);
  }

  async getAuditLogs(): Promise<AuditLogEntity[]> {
    return structuredClone(this.dataset.auditLogs);
  }

  async getSystemEvents(): Promise<SystemEventEntity[]> {
    return structuredClone(this.dataset.systemEvents);
  }
}
