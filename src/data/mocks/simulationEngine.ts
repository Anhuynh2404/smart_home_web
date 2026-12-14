import type {
  AccessEventEntity,
  AuditLogEntity,
  AutomationRuleEntity,
  CommandEntity,
  DeviceEntity,
  FaceRequestEntity,
  FaceUserEntity,
  HomeProfile,
  MemberRecord,
  NotificationEntity,
  NotificationSeverity,
  NotificationType,
  PowerState,
  SensorEntity,
  SystemDiagnostics,
  SystemEventEntity,
  TelemetryPoint,
  UserProfile,
  UserRole,
} from '@/domain/entities';
import type { SimulatedMemberView, SimulationScenario } from '@/domain/contracts/providers';
import {
  evaluateCommandTiming,
  reconcileExecutionAck,
  transitionCommand,
} from '@/domain/services/commandStateMachine';
import { hasCapability } from '@/domain/services/permissions';
import { buildMockDataset, MOCK_NOW_MS } from '@/data/mocks/scenarios';

const MAX_BUFFER_SIZE = 200;

export interface SimulationState {
  scenario: SimulationScenario;
  nowMs: number;
  simulatedLatencyMs: number;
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
  members: SimulatedMemberView[];
  auditLogs: AuditLogEntity[];
  systemEvents: SystemEventEntity[];
  cooldownActive: boolean;
}

type Listener = () => void;

function makeUlid(prefix: string, seq: number): string {
  const clean = prefix.toUpperCase().replace(/[^0-9A-HJKMNP-TV-Z]/g, '0');
  const suffix = String(seq).padStart(6, '0');
  return `${clean}01JABCDEFGHJKMNPQR${suffix}`.slice(0, 26);
}

function makeUuid(seq: number): string {
  return `3f2b8a52-7f2e-4a56-9d0f-${String(seq).padStart(12, '0')}`;
}

function buildMultiRangeSeries(baseNow: number): TelemetryPoint[] {
  const points: TelemetryPoint[] = [];
  // 30 days of hourly + recent 24h dense points with an intentional 2h gap for missing-data honesty
  for (let h = 24 * 30; h >= 25; h -= 6) {
    const ts = baseNow - h * 3600_000;
    const wave = Math.sin(h / 4) * 2.2;
    points.push({
      ts,
      temperatureC: Number((26.8 + wave).toFixed(1)),
      humidityPct: Number((63.0 - wave * 2.1).toFixed(1)),
    });
  }
  for (let h = 24; h >= 1; h -= 1) {
    const ts = baseNow - h * 3600_000;
    if (h === 8 || h === 7) {
      // Intentional missing sample gap (must NOT be rendered as 0)
      points.push({ ts });
      continue;
    }
    const wave = Math.sin(h / 3) * 1.6;
    points.push({
      ts,
      temperatureC: Number((27.2 + wave).toFixed(1)),
      humidityPct: Number((62.5 - wave * 1.8).toFixed(1)),
    });
  }
  // Last hour (every 10 minutes)
  for (let m = 50; m >= 0; m -= 10) {
    const ts = baseNow - m * 60_000;
    points.push({
      ts,
      temperatureC: Number((27.4 + (50 - m) * 0.01).toFixed(1)),
      humidityPct: Number((62.6 - (50 - m) * 0.01).toFixed(1)),
    });
  }
  return points;
}

/**
 * Single shared reactive Mock Simulation Engine for Phase 2.
 * All 12 modules read and mutate through this store so state stays 100% synchronized.
 */
export class MockSimulationEngine {
  private state: SimulationState;
  private listeners = new Set<Listener>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private processedCommandIds = new Set<string>();
  private seenNotificationKeys = new Set<string>();
  private seq = 100;

  constructor(initialScenario: SimulationScenario = 'NORMAL') {
    this.state = this.createInitialState(initialScenario);
  }

  private createInitialState(scenario: SimulationScenario): SimulationState {
    const base = buildMockDataset('normal-online');
    const now = MOCK_NOW_MS;

    const members: SimulatedMemberView[] = [
      {
        member: base.members[0]!,
        displayName: 'Nguyen An (Demo)',
        email: 'admin.demo@smarthome.local',
      },
      {
        member: base.members[1]!,
        displayName: 'Tran Binh (Demo)',
        email: 'member.demo@smarthome.local',
      },
      {
        member: base.members[2]!,
        displayName: 'Le Chi (Demo)',
        email: 'viewer.demo@smarthome.local',
      },
    ];

    const extraEvents: AccessEventEntity[] = [
      ...base.accessEvents,
      {
        eventId: '3f2b8a52-7f2e-4a56-9d0f-000000000002',
        ts: now - 1800_000,
        gatewayId: 'gw-pi3b-01',
        recognition: {
          result: 'REJECTED',
          reason: 'below_threshold',
          score: 0.29,
          margin: 0.03,
          latencyMs: 395,
          modelVersion: 'sim-mock-v0',
        },
        authorization: { result: 'DENIED', reason: 'RECOGNITION_REJECTED' },
        actuator: { result: 'NOT_ATTEMPTED' },
        doorState: { lock: 'UNKNOWN', position: 'UNKNOWN' },
        schemaVersion: 1,
      },
      {
        eventId: '3f2b8a52-7f2e-4a56-9d0f-000000000003',
        ts: now - 5400_000,
        gatewayId: 'gw-pi3b-01',
        faceUserId: 'fu_01JABCDEFGHJKMNPQRSTVWXY02',
        recognition: {
          result: 'ACCEPTED',
          reason: 'ok',
          score: 0.74,
          margin: 0.19,
          latencyMs: 430,
          modelVersion: 'sim-mock-v0',
        },
        authorization: { result: 'GRANTED', reason: 'OK' },
        actuator: { result: 'UNAVAILABLE' },
        doorState: { lock: 'UNKNOWN', position: 'UNKNOWN' },
        schemaVersion: 1,
      },
    ];

    const initial: SimulationState = {
      scenario,
      nowMs: now,
      simulatedLatencyMs: 350,
      home: base.home,
      user: base.user,
      member: base.member,
      devices: base.devices,
      sensors: base.sensors,
      telemetrySeries: buildMultiRangeSeries(now),
      commands: base.commands,
      diagnostics: base.diagnostics,
      faceUsers: base.faceUsers,
      faceRequests: base.faceRequests,
      accessEvents: extraEvents,
      notifications: base.notifications,
      automations: [
        ...base.automations,
        {
          ruleId: '01JABCDEFGHJKMNPQRSTVWXY23',
          name: 'Entryway motion -> Lamp ON (Draft)',
          enabled: false,
          trigger: { type: 'MOTION_DETECTED', sensorId: 'sensor-pir-01' },
          action: { type: 'DEVICE_COMMAND', deviceId: 'lamp-01', power: 'ON' },
          priority: 60,
          cooldownSeconds: 180,
          manualOverrideSeconds: 300,
          offlinePolicy: 'GATEWAY',
          createdBy: 'u_sim_admin',
          updatedAt: now - 1800_000,
          schemaVersion: 1,
        },
      ],
      members,
      auditLogs: base.auditLogs,
      systemEvents: base.systemEvents,
      cooldownActive: false,
    };

    return this.applyScenarioToState(initial, scenario);
  }

  private applyScenarioToState(
    draft: SimulationState,
    scenario: SimulationScenario
  ): SimulationState {
    const next = structuredClone(draft);
    next.scenario = scenario;
    const now = next.nowMs;
    const esp = next.diagnostics.nodes['node-esp32c3-01']!;

    // Reset baseline connectivity before applying targeted fault
    esp.status = 'ONLINE';
    esp.lastSeen = now - 5_000;
    next.diagnostics.gateway.status = 'ONLINE';
    next.diagnostics.gateway.lastSeen = now - 4_000;
    next.diagnostics.gateway.mqttBrokerUp = true;
    next.diagnostics.faceService.state = 'RUNNING';
    next.cooldownActive = false;

    for (const d of next.devices) {
      if (d.type !== 'DOOR_LOCK') {
        d.connection = 'ONLINE';
        d.lastSeen = now - 5_000;
        if (d.reportedState.power === 'UNKNOWN') {
          d.reportedState.power = d.desiredState?.power ?? 'OFF';
        }
      }
    }
    for (const s of next.sensors) {
      s.lastSeen = now - 5_000;
      s.reading.measuredAt = now - 5_000;
      s.reading.quality = 'VALID';
      if (s.kind === 'TEMPERATURE' && s.reading.value === undefined) s.reading.value = 27.6;
      if (s.kind === 'HUMIDITY' && s.reading.value === undefined) s.reading.value = 62.4;
    }

    switch (scenario) {
      case 'ESP32_OFFLINE':
        esp.status = 'OFFLINE';
        esp.lastSeen = now - 180_000;
        for (const d of next.devices) {
          if (d.nodeId === 'node-esp32c3-01') {
            d.connection = 'OFFLINE';
            d.lastSeen = now - 180_000;
            d.reportedState.power = 'UNKNOWN';
          }
        }
        this.pushSystemEvent(
          next,
          'WARNING',
          'GATEWAY',
          'CONNECTION',
          'NODE_OFFLINE',
          'events.nodeOffline',
          {
            nodeId: 'node-esp32c3-01',
          }
        );
        this.pushNotification(
          next,
          `esp-offline-${scenario}`,
          'DEVICE_OFFLINE',
          'WARNING',
          'notifications.deviceOffline.title',
          'notifications.deviceOffline.body',
          'device',
          'lamp-01'
        );
        break;
      case 'RASPBERRY_PI_OFFLINE':
        next.diagnostics.gateway.status = 'OFFLINE';
        next.diagnostics.gateway.lastSeen = now - 240_000;
        next.diagnostics.gateway.mqttBrokerUp = false;
        next.diagnostics.faceService.state = 'UNKNOWN';
        this.pushNotification(
          next,
          `pi-offline-${scenario}`,
          'GATEWAY_OFFLINE',
          'CRITICAL',
          'notifications.gatewayOffline.title',
          'notifications.gatewayOffline.body',
          'system',
          'gw-pi3b-01'
        );
        break;
      case 'MQTT_DISCONNECTED':
        next.diagnostics.gateway.mqttBrokerUp = false;
        this.pushSystemEvent(
          next,
          'ERROR',
          'GATEWAY',
          'CONNECTION',
          'MQTT_BROKER_DOWN',
          'events.mqttDown'
        );
        break;
      case 'FACE_SERVICE_UNAVAILABLE':
        next.diagnostics.faceService.state = 'ERROR';
        this.pushSystemEvent(
          next,
          'SECURITY',
          'GATEWAY',
          'FACE',
          'FACESERVICE_DOWN',
          'events.faceServiceDown'
        );
        break;
      case 'SENSOR_STALE':
        for (const s of next.sensors) {
          s.lastSeen = now - 95_000;
          s.reading.measuredAt = now - 95_000;
        }
        break;
      case 'SENSOR_INVALID':
        for (const s of next.sensors) {
          if (s.kind !== 'MOTION') {
            s.reading = { quality: 'INVALID', measuredAt: now - 4_000 };
          }
        }
        break;
      case 'UNKNOWN_PERSON':
        next.cooldownActive = true;
        this.pushAccessEvent(next, false);
        break;
      default:
        break;
    }
    return next;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }

  public getSnapshot(): SimulationState {
    return this.state;
  }

  public setScenario(scenario: SimulationScenario): void {
    this.clearTimers();
    this.state = this.applyScenarioToState(this.state, scenario);
    this.emit();
  }

  public setSimulatedLatency(ms: number): void {
    this.state = { ...this.state, simulatedLatencyMs: Math.max(0, Math.min(3000, ms)) };
    this.emit();
  }

  public reset(): void {
    this.clearTimers();
    this.processedCommandIds.clear();
    this.seenNotificationKeys.clear();
    this.seq = 100;
    this.state = this.createInitialState('NORMAL');
    this.emit();
  }

  public dispose(): void {
    this.clearTimers();
    this.listeners.clear();
  }

  private clearTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
  }

  private schedule(fn: () => void, delayMs: number): void {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, delayMs);
    this.timers.add(id);
  }

  private pushSystemEvent(
    target: SimulationState,
    level: SystemEventEntity['level'],
    source: SystemEventEntity['source'],
    category: SystemEventEntity['category'],
    code: string,
    messageKey: string,
    params?: Record<string, string | number | boolean>
  ): void {
    const ev: SystemEventEntity = {
      eventId: makeUlid('SE', ++this.seq),
      ts: target.nowMs,
      level,
      source,
      category,
      code,
      messageKey,
      ...(params ? { params } : {}),
      schemaVersion: 1,
    };
    target.systemEvents = [ev, ...target.systemEvents].slice(0, MAX_BUFFER_SIZE);
  }

  private pushAudit(
    target: SimulationState,
    actorRole: UserRole | 'GATEWAY' | 'SYSTEM',
    action: string,
    targetType: string,
    targetId: string,
    outcome: 'SUCCESS' | 'DENIED' | 'FAILED',
    details?: Record<string, string | number | boolean>
  ): void {
    const entry: AuditLogEntity = {
      auditId: makeUlid('AU', ++this.seq),
      ts: target.nowMs,
      actorUid: actorRole === 'GATEWAY' ? 'gateway:gw-pi3b-01' : target.user.uid,
      actorRole,
      action,
      targetType,
      targetId,
      outcome,
      ...(details ? { details } : {}),
      schemaVersion: 1,
    };
    target.auditLogs = [entry, ...target.auditLogs].slice(0, MAX_BUFFER_SIZE);
  }

  private pushNotification(
    target: SimulationState,
    dedupeKey: string,
    type: NotificationType,
    severity: NotificationSeverity,
    titleKey: string,
    bodyKey: string,
    refType?: string,
    refId?: string
  ): void {
    if (this.seenNotificationKeys.has(dedupeKey)) return;
    this.seenNotificationKeys.add(dedupeKey);
    const notif: NotificationEntity = {
      notificationId: makeUlid('NT', ++this.seq),
      type,
      severity,
      titleKey,
      bodyKey,
      ...(refType ? { refType } : {}),
      ...(refId ? { refId } : {}),
      createdAt: target.nowMs,
      read: false,
      schemaVersion: 1,
    };
    target.notifications = [notif, ...target.notifications].slice(0, MAX_BUFFER_SIZE);
  }

  /** FLOW-01: Send device command through approved state machine + scenario simulation */
  public sendDeviceCommand(input: {
    deviceId: string;
    power: PowerState;
    clientRequestId: string;
    actorRole?: UserRole;
    source?: 'USER' | 'AUTOMATION';
    overrideScenario?: SimulationScenario;
  }): CommandEntity {
    const role = input.actorRole ?? 'ADMIN';
    const next = structuredClone(this.state);
    next.nowMs += 1000;

    if (!hasCapability(role, 'CONTROL_DEVICES')) {
      this.pushAudit(next, role, 'DEVICE_COMMAND_SENT', 'device', input.deviceId, 'DENIED');
      this.state = next;
      this.emit();
      throw new Error('FORBIDDEN');
    }

    const device = next.devices.find((d) => d.deviceId === input.deviceId);
    if (!device) throw new Error('DEVICE_NOT_FOUND');
    if (device.type === 'DOOR_LOCK' || !device.controllable) {
      this.pushAudit(next, role, 'DEVICE_COMMAND_SENT', 'device', input.deviceId, 'DENIED', {
        reason: 'ACTION_FORBIDDEN_MVP',
      });
      this.state = next;
      this.emit();
      throw new Error('ACTION_FORBIDDEN_MVP');
    }

    if (next.diagnostics.gateway.status !== 'ONLINE' || !next.diagnostics.gateway.mqttBrokerUp) {
      throw new Error('GATEWAY_OFFLINE');
    }
    if (device.connection !== 'ONLINE') {
      throw new Error('DEVICE_OFFLINE');
    }

    // Idempotent replay check
    const existing = next.commands.find((c) => c.clientRequestId === input.clientRequestId);
    if (existing) return structuredClone(existing);

    // Supersede any existing in-flight command on this device
    if (device.pendingCommandId) {
      const prev = next.commands.find((c) => c.commandId === device.pendingCommandId);
      if (prev && (prev.status === 'PENDING' || prev.status === 'SENT')) {
        const sup = transitionCommand(prev, 'FAILED', next.nowMs, { errorCode: 'SUPERSEDED' });
        Object.assign(prev, sup.command);
      }
    }

    const nextVersion = (device.desiredState?.version ?? 0) + 1;
    const commandId = makeUlid('CM', ++this.seq);
    const cmd: CommandEntity = {
      commandId,
      deviceId: input.deviceId,
      action: 'SET_POWER',
      params: { power: input.power },
      status: 'PENDING',
      source: input.source ?? 'USER',
      issuedBy: input.source === 'AUTOMATION' ? 'automation:rule' : next.user.uid,
      clientRequestId: input.clientRequestId,
      desiredVersion: nextVersion,
      issuedAt: next.nowMs,
      expiresAt: next.nowMs + next.home.settings.commandTtlMs,
      ackDeadline: next.nowMs + next.home.settings.ackDeadlineMs,
      updatedAt: next.nowMs,
      schemaVersion: 1,
    };

    device.desiredState = {
      power: input.power,
      version: nextVersion,
      commandId,
      updatedAt: next.nowMs,
      requestedBy: cmd.issuedBy,
    };
    device.pendingCommandId = commandId;
    next.commands = [cmd, ...next.commands].slice(0, MAX_BUFFER_SIZE);
    this.pushAudit(next, role, 'DEVICE_COMMAND_SENT', 'device', input.deviceId, 'SUCCESS', {
      power: input.power,
      commandId,
    });
    this.pushSystemEvent(
      next,
      'INFO',
      'FUNCTION',
      'COMMAND',
      'COMMAND_CREATED',
      'events.commandCreated',
      {
        deviceId: input.deviceId,
        commandId,
      }
    );

    this.state = next;
    this.emit();

    const activeScenario = input.overrideScenario ?? this.state.scenario;
    const latency = this.state.simulatedLatencyMs;

    // Step 1: Transport PUBACK (PENDING -> SENT) — never execution success
    this.schedule(
      () => {
        this.advanceCommandToSent(commandId);
        // Step 2: Execution ack or fault per active scenario
        this.schedule(() => {
          this.completeSimulatedCommand(commandId, activeScenario);
        }, latency);
      },
      Math.max(80, Math.floor(latency / 2))
    );

    return structuredClone(cmd);
  }

  private advanceCommandToSent(commandId: string): void {
    const next = structuredClone(this.state);
    const cmd = next.commands.find((c) => c.commandId === commandId);
    if (!cmd || cmd.status !== 'PENDING') return;
    next.nowMs += 300;
    const res = transitionCommand(cmd, 'SENT', next.nowMs);
    if (res.ok) Object.assign(cmd, res.command);
    this.state = next;
    this.emit();
  }

  private completeSimulatedCommand(commandId: string, scenario: SimulationScenario): void {
    const next = structuredClone(this.state);
    const cmd = next.commands.find((c) => c.commandId === commandId);
    if (!cmd) return;
    const dev = next.devices.find((d) => d.deviceId === cmd.deviceId);
    if (!dev) return;

    next.nowMs += 600;

    if (scenario === 'COMMAND_FAILURE') {
      const res = transitionCommand(cmd, 'FAILED', next.nowMs, { errorCode: 'HW_FAULT' });
      Object.assign(cmd, res.command);
      if (dev.pendingCommandId === commandId) delete dev.pendingCommandId;
      this.pushNotification(
        next,
        `cmd-fail-${commandId}`,
        'COMMAND_FAILED',
        'WARNING',
        'notifications.commandFailed.title',
        'notifications.commandFailed.body',
        'device',
        dev.deviceId
      );
    } else if (scenario === 'COMMAND_TIMEOUT' || scenario === 'LATE_ACK') {
      const timedOut = evaluateCommandTiming(cmd, cmd.ackDeadline + 10);
      Object.assign(cmd, timedOut);
      if (dev.pendingCommandId === commandId) delete dev.pendingCommandId;
      this.pushNotification(
        next,
        `cmd-timeout-${commandId}`,
        'COMMAND_FAILED',
        'WARNING',
        'notifications.commandTimeout.title',
        'notifications.commandTimeout.body',
        'device',
        dev.deviceId
      );
      if (scenario === 'LATE_ACK') {
        const reconciled = reconcileExecutionAck(
          cmd,
          dev.reportedState,
          {
            commandId,
            desiredVersion: cmd.desiredVersion,
            result: 'OK',
            reportedPower: cmd.params.power,
            receivedAtMs: cmd.ackDeadline + 1500,
          },
          this.processedCommandIds
        );
        dev.reportedState = reconciled.reportedState;
        dev.lastSeen = next.nowMs;
        this.pushSystemEvent(next, 'WARNING', 'GATEWAY', 'COMMAND', 'LATE_ACK', 'events.lateAck', {
          commandId,
        });
      }
    } else if (scenario === 'OUT_OF_ORDER_ACK') {
      // First apply current command, then simulate an older stale ack that must be ignored
      const ok = reconcileExecutionAck(
        cmd,
        dev.reportedState,
        {
          commandId,
          desiredVersion: cmd.desiredVersion,
          result: 'OK',
          reportedPower: cmd.params.power,
          receivedAtMs: next.nowMs,
        },
        this.processedCommandIds
      );
      Object.assign(cmd, ok.command);
      dev.reportedState = ok.reportedState;
      this.processedCommandIds.add(commandId);
      if (dev.pendingCommandId === commandId) delete dev.pendingCommandId;

      const staleCheck = reconcileExecutionAck(
        cmd,
        dev.reportedState,
        {
          commandId: makeUlid('ST', ++this.seq),
          desiredVersion: Math.max(0, cmd.desiredVersion - 1),
          result: 'OK',
          reportedPower: cmd.params.power === 'ON' ? 'OFF' : 'ON',
          receivedAtMs: next.nowMs + 50,
        },
        this.processedCommandIds
      );
      dev.reportedState = staleCheck.reportedState;
      this.pushSystemEvent(
        next,
        'WARNING',
        'GATEWAY',
        'COMMAND',
        'OUT_OF_ORDER_ACK',
        'events.outOfOrderAck',
        { deviceId: dev.deviceId }
      );
    } else {
      // Normal / COMMAND_SUCCESS / DUPLICATE_ACK
      const ok = reconcileExecutionAck(
        cmd,
        dev.reportedState,
        {
          commandId,
          desiredVersion: cmd.desiredVersion,
          result: 'OK',
          reportedPower: cmd.params.power,
          receivedAtMs: next.nowMs,
        },
        this.processedCommandIds
      );
      Object.assign(cmd, ok.command);
      dev.reportedState = ok.reportedState;
      dev.lastSeen = next.nowMs;
      this.processedCommandIds.add(commandId);
      if (dev.pendingCommandId === commandId) delete dev.pendingCommandId;

      if (scenario === 'DUPLICATE_ACK') {
        this.pushSystemEvent(
          next,
          'INFO',
          'GATEWAY',
          'COMMAND',
          'DUPLICATE_IGNORED',
          'events.duplicateAckIgnored',
          { commandId }
        );
      }
    }

    this.state = next;
    this.emit();
  }

  /** FLOW-02: Simulate new DHT22 + PIR reading */
  public simulateSensorSample(
    tempC: number,
    humidityPct: number,
    motion: 'MOTION' | 'CLEAR'
  ): void {
    const next = structuredClone(this.state);
    next.nowMs += 10_000;
    const validTemp = Number.isFinite(tempC) && tempC >= -40 && tempC <= 80;
    const validHum = Number.isFinite(humidityPct) && humidityPct >= 0 && humidityPct <= 100;

    for (const s of next.sensors) {
      s.lastSeen = next.nowMs;
      s.updatedAt = next.nowMs;
      if (s.kind === 'TEMPERATURE') {
        s.reading = validTemp
          ? { value: tempC, quality: 'VALID', measuredAt: next.nowMs }
          : { quality: 'INVALID', measuredAt: next.nowMs };
      } else if (s.kind === 'HUMIDITY') {
        s.reading = validHum
          ? { value: humidityPct, quality: 'VALID', measuredAt: next.nowMs }
          : { quality: 'INVALID', measuredAt: next.nowMs };
      } else {
        s.reading = { state: motion, quality: 'VALID', measuredAt: next.nowMs };
      }
    }

    if (validTemp && validHum) {
      next.telemetrySeries = [
        ...next.telemetrySeries,
        { ts: next.nowMs, temperatureC: tempC, humidityPct },
      ].slice(-MAX_BUFFER_SIZE);
    }

    this.state = next;
    this.emit();
  }

  /** FLOW-03: Simulate a 5-fact facial recognition access event */
  private pushAccessEvent(target: SimulationState, accepted: boolean): AccessEventEntity {
    const activeUser = target.faceUsers.find((u) => u.status === 'ACTIVE');
    const ev: AccessEventEntity = {
      eventId: makeUuid(++this.seq),
      ts: target.nowMs,
      gatewayId: target.diagnostics.gateway.gatewayId,
      ...(accepted && activeUser ? { faceUserId: activeUser.faceUserId } : {}),
      recognition: accepted
        ? {
            result: 'ACCEPTED',
            reason: 'ok',
            score: 0.77,
            margin: 0.2,
            latencyMs: 415,
            modelVersion: 'sim-mock-v0',
          }
        : {
            result: 'REJECTED',
            reason: 'below_threshold',
            score: 0.28,
            margin: 0.03,
            latencyMs: 410,
            modelVersion: 'sim-mock-v0',
          },
      authorization: accepted
        ? { result: 'GRANTED', reason: 'OK' }
        : { result: 'DENIED', reason: 'RECOGNITION_REJECTED' },
      actuator: { result: accepted ? 'UNAVAILABLE' : 'NOT_ATTEMPTED' },
      doorState: { lock: 'UNKNOWN', position: 'UNKNOWN' },
      schemaVersion: 1,
    };

    target.accessEvents = [ev, ...target.accessEvents].slice(0, MAX_BUFFER_SIZE);
    if (!accepted) {
      this.pushNotification(
        target,
        `unknown-${ev.eventId}`,
        'UNKNOWN_PERSON',
        'WARNING',
        'notifications.unknownPerson.title',
        'notifications.unknownPerson.body',
        'accessEvent',
        ev.eventId
      );
      this.pushSystemEvent(
        target,
        'SECURITY',
        'GATEWAY',
        'ACCESS',
        'RECOGNITION_REJECTED',
        'events.recognitionRejected'
      );
    }
    return ev;
  }

  public triggerSimulatedRecognition(accepted: boolean): AccessEventEntity {
    const next = structuredClone(this.state);
    next.nowMs += 2000;
    const ev = this.pushAccessEvent(next, accepted);
    this.state = next;
    this.emit();
    return ev;
  }

  /** FLOW-04: Face enrollment, activation, deletion with simulated Pi confirmation */
  public requestFaceEnrollment(input: {
    displayName: string;
    consentConfirmed: boolean;
    linkedUid?: string;
    actorRole?: UserRole;
  }): FaceRequestEntity {
    const role = input.actorRole ?? 'ADMIN';
    if (!hasCapability(role, 'MANAGE_FACES')) throw new Error('FORBIDDEN');
    if (!input.consentConfirmed) throw new Error('CONSENT_REQUIRED');
    if (this.state.diagnostics.faceService.state !== 'RUNNING') {
      throw new Error('FACE_SERVICE_UNAVAILABLE');
    }

    const next = structuredClone(this.state);
    next.nowMs += 1000;
    const faceUserId = `fu_${makeUlid('FU', ++this.seq)}`;
    const requestId = makeUlid('FR', ++this.seq);

    const newUser: FaceUserEntity = {
      faceUserId,
      displayName: input.displayName.trim(),
      status: 'PENDING_ENROLLMENT',
      ...(input.linkedUid ? { linkedUid: input.linkedUid } : {}),
      sampleCount: 0,
      modelVersion: 'sim-mock-v0',
      consentRecordedAt: next.nowMs,
      consentRecordedBy: next.user.uid,
      pendingRequestId: requestId,
      createdAt: next.nowMs,
      updatedAt: next.nowMs,
      schemaVersion: 1,
    };

    const req: FaceRequestEntity = {
      requestId,
      type: 'ENROLL',
      faceUserId,
      status: 'QUEUED',
      requestedBy: next.user.uid,
      createdAt: next.nowMs,
      expiresAt: next.nowMs + 300_000,
      schemaVersion: 1,
    };

    next.faceUsers = [newUser, ...next.faceUsers];
    next.faceRequests = [req, ...next.faceRequests].slice(0, MAX_BUFFER_SIZE);
    this.pushAudit(next, role, 'FACE_ENROLL_REQUESTED', 'faceUser', faceUserId, 'SUCCESS');
    this.state = next;
    this.emit();

    const willFail = this.state.scenario === 'ENROLLMENT_FAILURE';
    this.schedule(
      () => {
        const s2 = structuredClone(this.state);
        const r2 = s2.faceRequests.find((r) => r.requestId === requestId);
        if (r2) r2.status = 'IN_PROGRESS';
        this.state = s2;
        this.emit();

        this.schedule(
          () => {
            const s3 = structuredClone(this.state);
            s3.nowMs += 2000;
            const r3 = s3.faceRequests.find((r) => r.requestId === requestId);
            const u3 = s3.faceUsers.find((u) => u.faceUserId === faceUserId);
            if (r3 && u3) {
              if (willFail) {
                r3.status = 'FAILED';
                r3.failureReason = 'LOW_QUALITY';
                r3.completedAt = s3.nowMs;
                r3.confirmedBy = 'GATEWAY';
                u3.status = 'ENROLLMENT_FAILED';
                delete u3.pendingRequestId;
                this.pushNotification(
                  s3,
                  `enroll-fail-${requestId}`,
                  'FACE_REQUEST_RESULT',
                  'WARNING',
                  'notifications.enrollmentFailed.title',
                  'notifications.enrollmentFailed.body',
                  'faceUser',
                  faceUserId
                );
              } else {
                r3.status = 'COMPLETED';
                r3.completedAt = s3.nowMs;
                r3.confirmedBy = 'GATEWAY';
                u3.status = 'ACTIVE';
                u3.sampleCount = 6;
                u3.enrolledAt = s3.nowMs;
                u3.updatedAt = s3.nowMs;
                delete u3.pendingRequestId;
                s3.diagnostics.faceService.activeUsers = s3.faceUsers.filter(
                  (u) => u.status === 'ACTIVE'
                ).length;
                this.pushAudit(
                  s3,
                  'GATEWAY',
                  'FACE_ENROLL_CONFIRMED',
                  'faceUser',
                  faceUserId,
                  'SUCCESS'
                );
              }
            }
            this.state = s3;
            this.emit();
          },
          Math.max(200, this.state.simulatedLatencyMs)
        );
      },
      Math.max(150, Math.floor(this.state.simulatedLatencyMs / 2))
    );

    return structuredClone(req);
  }

  public requestFaceActivation(input: {
    faceUserId: string;
    active: boolean;
    actorRole?: UserRole;
  }): FaceRequestEntity {
    const role = input.actorRole ?? 'ADMIN';
    if (!hasCapability(role, 'MANAGE_FACES')) throw new Error('FORBIDDEN');
    const next = structuredClone(this.state);
    next.nowMs += 500;
    const requestId = makeUlid('FA', ++this.seq);
    const req: FaceRequestEntity = {
      requestId,
      type: 'SET_ACTIVE',
      faceUserId: input.faceUserId,
      active: input.active,
      status: 'QUEUED',
      requestedBy: next.user.uid,
      createdAt: next.nowMs,
      expiresAt: next.nowMs + 300_000,
      schemaVersion: 1,
    };
    next.faceRequests = [req, ...next.faceRequests].slice(0, MAX_BUFFER_SIZE);
    this.pushAudit(
      next,
      role,
      'FACE_ACTIVATION_REQUESTED',
      'faceUser',
      input.faceUserId,
      'SUCCESS',
      {
        active: input.active,
      }
    );
    this.state = next;
    this.emit();

    this.schedule(
      () => {
        const s2 = structuredClone(this.state);
        const u = s2.faceUsers.find((f) => f.faceUserId === input.faceUserId);
        const r = s2.faceRequests.find((f) => f.requestId === requestId);
        if (u && r) {
          u.status = input.active ? 'ACTIVE' : 'INACTIVE';
          u.updatedAt = s2.nowMs + 500;
          r.status = 'COMPLETED';
          r.confirmedBy = 'GATEWAY';
          r.completedAt = s2.nowMs + 500;
          s2.diagnostics.faceService.activeUsers = s2.faceUsers.filter(
            (f) => f.status === 'ACTIVE'
          ).length;
          this.pushAudit(
            s2,
            'GATEWAY',
            'FACE_ACTIVATION_CONFIRMED',
            'faceUser',
            input.faceUserId,
            'SUCCESS'
          );
        }
        this.state = s2;
        this.emit();
      },
      Math.max(150, this.state.simulatedLatencyMs)
    );

    return structuredClone(req);
  }

  public requestFaceDeletion(input: {
    faceUserId: string;
    confirmName: string;
    actorRole?: UserRole;
  }): FaceRequestEntity {
    const role = input.actorRole ?? 'ADMIN';
    if (!hasCapability(role, 'MANAGE_FACES')) throw new Error('FORBIDDEN');
    const targetUser = this.state.faceUsers.find((u) => u.faceUserId === input.faceUserId);
    if (!targetUser || targetUser.displayName !== input.confirmName) {
      throw new Error('INVALID_ARGUMENT');
    }

    const next = structuredClone(this.state);
    next.nowMs += 500;
    const requestId = makeUlid('FD', ++this.seq);
    const u = next.faceUsers.find((f) => f.faceUserId === input.faceUserId)!;
    u.status = 'PENDING_DELETION';
    u.pendingRequestId = requestId;

    const req: FaceRequestEntity = {
      requestId,
      type: 'DELETE',
      faceUserId: input.faceUserId,
      status: 'QUEUED',
      requestedBy: next.user.uid,
      createdAt: next.nowMs,
      expiresAt: next.nowMs + 300_000,
      schemaVersion: 1,
    };
    next.faceRequests = [req, ...next.faceRequests].slice(0, MAX_BUFFER_SIZE);
    this.pushAudit(next, role, 'FACE_DELETE_REQUESTED', 'faceUser', input.faceUserId, 'SUCCESS');
    this.state = next;
    this.emit();

    this.schedule(
      () => {
        const s2 = structuredClone(this.state);
        s2.faceUsers = s2.faceUsers.filter((f) => f.faceUserId !== input.faceUserId);
        const r = s2.faceRequests.find((f) => f.requestId === requestId);
        if (r) {
          r.status = 'COMPLETED';
          r.confirmedBy = 'GATEWAY';
          r.completedAt = s2.nowMs + 500;
        }
        s2.diagnostics.faceService.activeUsers = s2.faceUsers.filter(
          (f) => f.status === 'ACTIVE'
        ).length;
        this.pushAudit(
          s2,
          'GATEWAY',
          'FACE_DELETE_CONFIRMED',
          'faceUser',
          input.faceUserId,
          'SUCCESS'
        );
        this.state = s2;
        this.emit();
      },
      Math.max(200, this.state.simulatedLatencyMs)
    );

    return structuredClone(req);
  }

  /** FLOW-05: User Management with Last-ADMIN Protection */
  public upsertSimulatedMember(input: {
    uid?: string;
    displayName: string;
    email: string;
    role: UserRole;
    actorRole: UserRole;
  }): void {
    if (!hasCapability(input.actorRole, 'MANAGE_USERS')) throw new Error('FORBIDDEN');
    const next = structuredClone(this.state);
    next.nowMs += 500;

    if (input.uid) {
      const existing = next.members.find((m) => m.member.uid === input.uid);
      if (!existing) throw new Error('NOT_FOUND');
      const activeAdmins = next.members.filter(
        (m) => m.member.role === 'ADMIN' && m.member.status === 'ACTIVE'
      );
      if (existing.member.role === 'ADMIN' && input.role !== 'ADMIN' && activeAdmins.length <= 1) {
        throw new Error('LAST_ADMIN');
      }
      existing.displayName = input.displayName.trim();
      existing.email = input.email.trim().toLowerCase();
      existing.member.role = input.role;
      existing.member.updatedAt = next.nowMs;
      this.pushAudit(next, input.actorRole, 'MEMBER_ROLE_CHANGED', 'member', input.uid, 'SUCCESS', {
        role: input.role,
      });
    } else {
      const uid = `u_sim_${++this.seq}`;
      next.members.push({
        displayName: input.displayName.trim(),
        email: input.email.trim().toLowerCase(),
        member: {
          uid,
          role: input.role,
          status: 'ACTIVE',
          invitedBy: next.user.uid,
          createdAt: next.nowMs,
          updatedAt: next.nowMs,
          schemaVersion: 1,
        },
      });
      this.pushAudit(next, input.actorRole, 'MEMBER_INVITED', 'member', uid, 'SUCCESS', {
        role: input.role,
      });
    }
    this.state = next;
    this.emit();
  }

  public toggleMemberStatus(uid: string, actorRole: UserRole): void {
    if (!hasCapability(actorRole, 'MANAGE_USERS')) throw new Error('FORBIDDEN');
    const next = structuredClone(this.state);
    const target = next.members.find((m) => m.member.uid === uid);
    if (!target) throw new Error('NOT_FOUND');
    const activeAdmins = next.members.filter(
      (m) => m.member.role === 'ADMIN' && m.member.status === 'ACTIVE'
    );
    if (
      target.member.role === 'ADMIN' &&
      target.member.status === 'ACTIVE' &&
      activeAdmins.length <= 1
    ) {
      throw new Error('LAST_ADMIN');
    }
    target.member.status = target.member.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    target.member.updatedAt = next.nowMs + 500;
    this.pushAudit(next, actorRole, 'MEMBER_STATUS_CHANGED', 'member', uid, 'SUCCESS', {
      status: target.member.status,
    });
    this.state = next;
    this.emit();
  }

  /** FLOW-06: Automation CRUD & Simulated Trigger via shared Command Service */
  public upsertAutomation(
    rule: Omit<AutomationRuleEntity, 'ruleId' | 'createdBy' | 'updatedAt' | 'schemaVersion'> & {
      ruleId?: string;
    },
    actorRole: UserRole
  ): void {
    if (!hasCapability(actorRole, 'MANAGE_AUTOMATION')) throw new Error('FORBIDDEN');
    if (rule.action.type === 'DEVICE_COMMAND' && rule.action.deviceId?.startsWith('door')) {
      throw new Error('ACTION_FORBIDDEN_MVP');
    }
    const next = structuredClone(this.state);
    next.nowMs += 500;
    const ruleId = rule.ruleId ?? makeUlid('AR', ++this.seq);
    const full: AutomationRuleEntity = {
      ...rule,
      ruleId,
      createdBy: next.user.uid,
      updatedAt: next.nowMs,
      schemaVersion: 1,
    };
    const idx = next.automations.findIndex((a) => a.ruleId === ruleId);
    if (idx >= 0) {
      next.automations[idx] = full;
    } else {
      next.automations = [full, ...next.automations];
    }
    this.pushAudit(next, actorRole, 'AUTOMATION_UPSERTED', 'automation', ruleId, 'SUCCESS');
    this.state = next;
    this.emit();
  }

  public deleteAutomation(ruleId: string, actorRole: UserRole): void {
    if (!hasCapability(actorRole, 'MANAGE_AUTOMATION')) throw new Error('FORBIDDEN');
    const next = structuredClone(this.state);
    next.automations = next.automations.filter((a) => a.ruleId !== ruleId);
    this.pushAudit(next, actorRole, 'AUTOMATION_DELETED', 'automation', ruleId, 'SUCCESS');
    this.state = next;
    this.emit();
  }

  public simulateAutomationRun(ruleId: string, actorRole: UserRole): void {
    const rule = this.state.automations.find((a) => a.ruleId === ruleId);
    if (!rule) return;
    if (rule.action.type === 'DEVICE_COMMAND' && rule.action.deviceId && rule.action.power) {
      this.sendDeviceCommand({
        deviceId: rule.action.deviceId,
        power: rule.action.power,
        clientRequestId: makeUuid(++this.seq),
        actorRole,
        source: 'AUTOMATION',
      });
    }
    const next = structuredClone(this.state);
    const r = next.automations.find((a) => a.ruleId === ruleId);
    if (r) {
      r.lastRunAt = next.nowMs;
      r.lastResult = 'SUCCESS';
    }
    if (rule.action.type === 'NOTIFY') {
      this.pushNotification(
        next,
        `auto-notif-${ruleId}-${next.nowMs}`,
        'SECURITY_ALERT',
        rule.action.notifySeverity ?? 'INFO',
        rule.action.notifyTitleKey ?? 'notifications.automationTriggered.title',
        'notifications.automationTriggered.body',
        'automation',
        ruleId
      );
    }
    this.state = next;
    this.emit();
  }

  /** Notifications */
  public markNotificationRead(notificationId: string): void {
    const next = structuredClone(this.state);
    const n = next.notifications.find((item) => item.notificationId === notificationId);
    if (n && !n.read) {
      n.read = true;
      n.readAt = next.nowMs;
      this.state = next;
      this.emit();
    }
  }

  public markAllNotificationsRead(): void {
    const next = structuredClone(this.state);
    for (const n of next.notifications) {
      if (!n.read) {
        n.read = true;
        n.readAt = next.nowMs;
      }
    }
    this.state = next;
    this.emit();
  }

  public updateUserProfile(displayName: string): void {
    const next = structuredClone(this.state);
    next.user.displayName = displayName.trim().slice(0, 60);
    this.state = next;
    this.emit();
  }
}

export const sharedSimulationEngine = new MockSimulationEngine('NORMAL');
