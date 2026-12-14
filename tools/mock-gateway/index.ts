/**
 * Smart Home IoT — Controlled Mock IoT Gateway (Phase 3 / V0.4-dev)
 *
 * Simulates ESP32-C3 + Raspberry Pi 3B + local FaceService against Firebase Local Emulator Suite.
 * SAFETY GUARDS:
 * - Strictly refuses any non-emulator / non-localhost target (ADR-002, ADR-019).
 * - Never generates, reads, or uploads biometric images or embeddings (SEC-006).
 * - Never performs remote door unlock (SYS-FR-017, SEC-007).
 */
import * as crypto from 'node:crypto';
import { admin, type AdminDatabase, type AdminDataSnapshot } from '../emulator/adminClient';

export type GatewayScenario =
  | 'NORMAL'
  | 'ESP32_OFFLINE'
  | 'RASPBERRY_PI_OFFLINE'
  | 'FACE_SERVICE_UNAVAILABLE'
  | 'SENSOR_STALE'
  | 'SENSOR_INVALID'
  | 'COMMAND_SUCCESS'
  | 'COMMAND_FAILURE'
  | 'COMMAND_TIMEOUT'
  | 'LATE_ACK'
  | 'DUPLICATE_ACK'
  | 'OUT_OF_ORDER_ACK'
  | 'EXPIRED_COMMAND'
  | 'UNKNOWN_PERSON'
  | 'ENROLLMENT_FAILURE'
  | 'GATEWAY_RESTART';

const MAX_EVENT_BUFFER = 50;

export interface GatewayOptions {
  projectId?: string;
  homeId?: string;
  databaseEmulatorHost?: string;
  scenario?: GatewayScenario;
  ackDelayMs?: number;
  heartbeatIntervalMs?: number;
}

function assertLocalEmulator(projectId: string, dbHost: string): void {
  if (projectId !== 'demo-smart-home-iot') {
    throw new Error(
      `[MOCK-GW GUARD] Project "${projectId}" is forbidden. Only demo-smart-home-iot.`
    );
  }
  if (!dbHost.startsWith('127.0.0.1:') && !dbHost.startsWith('localhost:')) {
    throw new Error(`[MOCK-GW GUARD] Database host "${dbHost}" is not local emulator.`);
  }
}

function makeEventId(): string {
  return `01JGW${Date.now().toString(36).toUpperCase().padStart(10, '0')}${crypto
    .randomBytes(5)
    .toString('hex')
    .toUpperCase()}`;
}

export class MockIotGateway {
  private readonly projectId: string;
  private readonly homeId: string;
  private readonly dbHost: string;
  private readonly ackDelayMs: number;
  private readonly heartbeatIntervalMs: number;

  private scenario: GatewayScenario;
  private running = false;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly processedCommands = new Set<string>();
  private readonly processedFaceReqs = new Set<string>();
  private readonly eventBuffer: Array<Record<string, unknown>> = [];
  private commandListener: ((snap: AdminDataSnapshot) => void) | null = null;
  private faceListener: ((snap: AdminDataSnapshot) => void) | null = null;

  constructor(opts: GatewayOptions = {}) {
    this.projectId = opts.projectId ?? process.env.FIREBASE_PROJECT_ID ?? 'demo-smart-home-iot';
    this.homeId = opts.homeId ?? 'home-demo-01';
    this.dbHost =
      opts.databaseEmulatorHost ?? process.env.FIREBASE_DATABASE_EMULATOR_HOST ?? '127.0.0.1:9000';
    this.scenario =
      opts.scenario ?? ((process.env.GATEWAY_SCENARIO as GatewayScenario) || 'NORMAL');
    this.ackDelayMs = opts.ackDelayMs ?? 120;
    this.heartbeatIntervalMs = opts.heartbeatIntervalMs ?? 5000;

    assertLocalEmulator(this.projectId, this.dbHost);
    process.env.FIREBASE_DATABASE_EMULATOR_HOST = this.dbHost;

    if (admin.apps.length === 0) {
      admin.initializeApp({
        projectId: this.projectId,
        databaseURL: `http://${this.dbHost}?ns=${this.projectId}-default-rtdb`,
      });
    }
  }

  private db(): AdminDatabase {
    return admin.database();
  }

  setScenario(next: GatewayScenario): void {
    this.scenario = next;
  }

  getScenario(): GatewayScenario {
    return this.scenario;
  }

  async applyScenarioState(scenario: GatewayScenario): Promise<void> {
    this.scenario = scenario;
    const now = Date.now();
    const db = this.db();
    const base = `homes/${this.homeId}`;

    if (scenario === 'ESP32_OFFLINE') {
      await db.ref(`${base}/system/nodes/node-esp32c3-01`).update({
        status: 'OFFLINE',
        updatedAt: now,
      });
      await db.ref(`${base}/devices/lamp-01`).update({ connection: 'OFFLINE', updatedAt: now });
      await db.ref(`${base}/devices/fan-01`).update({ connection: 'OFFLINE', updatedAt: now });
      await this.writeSystemEvent('WARNING', 'CONNECTION', 'NODE_OFFLINE', 'event.node_offline', {
        nodeId: 'node-esp32c3-01',
      });
      return;
    }

    if (scenario === 'RASPBERRY_PI_OFFLINE') {
      await db.ref(`${base}/system/gateway`).update({ status: 'OFFLINE', updatedAt: now });
      await db.ref(`${base}/system/faceService`).update({ state: 'STOPPED', updatedAt: now });
      await this.writeSystemEvent(
        'ERROR',
        'CONNECTION',
        'GATEWAY_OFFLINE',
        'event.gateway_offline'
      );
      return;
    }

    if (scenario === 'FACE_SERVICE_UNAVAILABLE') {
      await db.ref(`${base}/system/faceService`).update({ state: 'ERROR', updatedAt: now });
      await this.writeSystemEvent('ERROR', 'FACE', 'FACESERVICE_ERROR', 'event.faceservice_error');
      return;
    }

    if (scenario === 'SENSOR_STALE') {
      const staleTs = now - 120_000;
      await db.ref(`${base}/sensors/sensor-temp-01`).update({
        lastSeen: staleTs,
        updatedAt: staleTs,
        reading: { value: 27.1, quality: 'VALID', measuredAt: staleTs },
      });
      return;
    }

    if (scenario === 'SENSOR_INVALID') {
      await db.ref(`${base}/sensors/sensor-temp-01`).update({
        lastSeen: now,
        updatedAt: now,
        reading: { quality: 'INVALID', measuredAt: now },
      });
      return;
    }

    if (scenario === 'UNKNOWN_PERSON') {
      const eventId = crypto.randomUUID();
      await db.ref(`${base}/accessEvents/${eventId}`).set({
        eventId,
        ts: now,
        gatewayId: 'gw-pi3b-sim-01',
        recognition: {
          result: 'REJECTED',
          reason: 'below_threshold',
          score: 0.24,
          margin: 0.03,
          latencyMs: 590,
          modelVersion: 'sim-cnn-arcface-int8-v0',
        },
        authorization: { result: 'DENIED', reason: 'RECOGNITION_REJECTED' },
        actuator: { result: 'NOT_ATTEMPTED' },
        doorState: { lock: 'UNKNOWN', position: 'UNKNOWN' },
        schemaVersion: 1,
      });
      return;
    }

    // NORMAL or restore online state
    await db.ref(`${base}/system/gateway`).update({
      status: 'ONLINE',
      lastSeen: now,
      updatedAt: now,
      mqttBrokerUp: true,
    });
    await db.ref(`${base}/system/faceService`).update({ state: 'RUNNING', updatedAt: now });
    await db.ref(`${base}/system/nodes/node-esp32c3-01`).update({
      status: 'ONLINE',
      lastSeen: now,
      updatedAt: now,
    });
    await db.ref(`${base}/devices/lamp-01`).update({
      connection: 'ONLINE',
      lastSeen: now,
      updatedAt: now,
    });
    await db.ref(`${base}/devices/fan-01`).update({
      connection: 'ONLINE',
      lastSeen: now,
      updatedAt: now,
    });
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    const db = this.db();
    const base = `homes/${this.homeId}`;

    // Mark already-existing commands & faceRequests so restart doesn't replay old ones
    const [existingCmds, existingFaceReqs] = await Promise.all([
      db.ref(`${base}/commands`).get(),
      db.ref(`${base}/faceRequests`).get(),
    ]);
    if (existingCmds.exists()) {
      for (const [id, val] of Object.entries(
        existingCmds.val() as Record<string, { status?: string }>
      )) {
        if (val?.status !== 'PENDING') this.processedCommands.add(id);
      }
    }
    if (existingFaceReqs.exists()) {
      for (const [id, val] of Object.entries(
        existingFaceReqs.val() as Record<string, { status?: string }>
      )) {
        if (val?.status !== 'QUEUED') this.processedFaceReqs.add(id);
      }
    }

    const cmdRef = db.ref(`${base}/commands`);
    this.commandListener = (snap) => {
      const cmd = snap.val() as {
        commandId: string;
        deviceId: string;
        params: { power: 'ON' | 'OFF' };
        status: string;
        desiredVersion: number;
        expiresAt: number;
        ackDeadline: number;
      } | null;
      if (!cmd || cmd.status !== 'PENDING') return;
      if (this.processedCommands.has(cmd.commandId)) return;
      this.processedCommands.add(cmd.commandId);
      void this.handlePendingCommand(cmd);
    };
    cmdRef.on('child_added', this.commandListener);

    const faceRef = db.ref(`${base}/faceRequests`);
    this.faceListener = (snap) => {
      const req = snap.val() as {
        requestId: string;
        type: 'ENROLL' | 'SET_ACTIVE' | 'DELETE';
        faceUserId: string;
        active?: boolean;
        status: string;
      } | null;
      if (!req || req.status !== 'QUEUED') return;
      if (this.processedFaceReqs.has(req.requestId)) return;
      this.processedFaceReqs.add(req.requestId);
      void this.handleFaceRequest(req);
    };
    faceRef.on('child_added', this.faceListener);

    this.heartbeatTimer = setInterval(() => {
      void this.emitHeartbeat();
    }, this.heartbeatIntervalMs);

    await this.writeSystemEvent('INFO', 'SYSTEM', 'GATEWAY_STARTED', 'event.gateway_started');
  }

  async stop(): Promise<void> {
    if (!this.running) return;
    this.running = false;
    const db = this.db();
    const base = `homes/${this.homeId}`;
    if (this.commandListener) {
      db.ref(`${base}/commands`).off('child_added', this.commandListener);
      this.commandListener = null;
    }
    if (this.faceListener) {
      db.ref(`${base}/faceRequests`).off('child_added', this.faceListener);
      this.faceListener = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private async emitHeartbeat(): Promise<void> {
    if (!this.running) return;
    if (this.scenario === 'RASPBERRY_PI_OFFLINE') return;
    const now = Date.now();
    const base = `homes/${this.homeId}`;
    await this.db().ref(`${base}/system/gateway`).update({
      status: 'ONLINE',
      lastSeen: now,
      updatedAt: now,
      eventQueueDepth: this.eventBuffer.length,
    });
    if (
      this.scenario !== 'ESP32_OFFLINE' &&
      this.scenario !== 'SENSOR_STALE' &&
      this.scenario !== 'SENSOR_INVALID'
    ) {
      await this.db().ref(`${base}/system/nodes/node-esp32c3-01`).update({
        status: 'ONLINE',
        lastSeen: now,
        updatedAt: now,
      });
      await this.db().ref(`${base}/devices/lamp-01`).update({ lastSeen: now });
      await this.db().ref(`${base}/devices/fan-01`).update({ lastSeen: now });
    }
  }

  async handlePendingCommand(cmd: {
    commandId: string;
    deviceId: string;
    params: { power: 'ON' | 'OFF' };
    status: string;
    desiredVersion: number;
    expiresAt: number;
    ackDeadline: number;
  }): Promise<void> {
    const db = this.db();
    const base = `homes/${this.homeId}`;
    const cmdRef = db.ref(`${base}/commands/${cmd.commandId}`);
    const devRef = db.ref(`${base}/devices/${cmd.deviceId}`);
    const now = Date.now();

    // Never touch DOOR_LOCK
    if (cmd.deviceId === 'door-01' || cmd.deviceId.toLowerCase().includes('door')) {
      return;
    }

    // ADR-017: Never execute expired commands
    if (now > cmd.expiresAt || this.scenario === 'EXPIRED_COMMAND') {
      await cmdRef.update({
        status: 'EXPIRED',
        errorCode: 'EXPIRED_AT_NODE',
        updatedAt: now,
      });
      await devRef.child('pendingCommandId').remove();
      await this.writeSystemEvent(
        'WARNING',
        'COMMAND',
        'COMMAND_EXPIRED',
        'event.command_expired',
        {
          commandId: cmd.commandId,
          deviceId: cmd.deviceId,
        }
      );
      return;
    }

    // Transition PENDING -> SENT
    await cmdRef.update({ status: 'SENT', sentAt: now, updatedAt: now });

    if (this.scenario === 'COMMAND_TIMEOUT') {
      // Deliberately withhold acknowledgement so timeout sweep marks TIMEOUT
      return;
    }

    if (this.ackDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.ackDelayMs));
    }

    const ackNow = Date.now();

    if (this.scenario === 'COMMAND_FAILURE') {
      await cmdRef.update({
        status: 'FAILED',
        errorCode: 'HW_FAULT',
        ackedAt: ackNow,
        updatedAt: ackNow,
      });
      await devRef.child('pendingCommandId').remove();
      return;
    }

    if (this.scenario === 'LATE_ACK') {
      // Simulate command already marked TIMEOUT, then late ack reconciles reportedState ONLY
      await cmdRef.update({
        status: 'TIMEOUT',
        errorCode: 'DEVICE_OFFLINE',
        updatedAt: ackNow,
      });
      await devRef.child('pendingCommandId').remove();
      await devRef.child('reportedState').set({
        power: cmd.params.power,
        ackCommandId: cmd.commandId,
        ackVersion: cmd.desiredVersion,
        feedbackMode: 'OPEN_LOOP',
        reportedAt: ackNow + 50,
      });
      await this.writeSystemEvent('WARNING', 'COMMAND', 'LATE_ACK', 'event.late_ack', {
        commandId: cmd.commandId,
        deviceId: cmd.deviceId,
      });
      return;
    }

    const devSnap = await devRef.get();
    const devVal = devSnap.val() as { reportedState?: { ackVersion?: number } } | null;
    const currentAckVersion = Number(devVal?.reportedState?.ackVersion ?? 0);

    if (this.scenario === 'OUT_OF_ORDER_ACK' || cmd.desiredVersion < currentAckVersion) {
      await this.writeSystemEvent(
        'WARNING',
        'COMMAND',
        'OUT_OF_ORDER_ACK',
        'event.out_of_order_ack',
        {
          commandId: cmd.commandId,
          desiredVersion: cmd.desiredVersion,
          currentAckVersion,
        }
      );
      return;
    }

    // Normal SUCCESS reconciliation
    await devRef.update({
      reportedState: {
        power: cmd.params.power,
        ackCommandId: cmd.commandId,
        ackVersion: cmd.desiredVersion,
        feedbackMode: 'OPEN_LOOP',
        reportedAt: ackNow,
      },
      pendingCommandId: null,
      lastSeen: ackNow,
      updatedAt: ackNow,
    });

    await cmdRef.update({
      status: 'SUCCESS',
      ackedAt: ackNow,
      resultState: { power: cmd.params.power },
      updatedAt: ackNow,
    });

    if (this.scenario === 'DUPLICATE_ACK') {
      await this.writeSystemEvent(
        'INFO',
        'COMMAND',
        'DUPLICATE_ACK_IGNORED',
        'event.duplicate_ack_ignored',
        { commandId: cmd.commandId }
      );
    }
  }

  /**
   * Validates and applies an external/simulated execution acknowledgement (Task 05 / CMD-20).
   * Rejects ACKs with wrong homeId, unknown commandId, mismatched deviceId, invalid version,
   * or out-of-order version without mutating authoritative reportedState.
   */
  async applyExecutionAck(ack: {
    homeId: string;
    commandId: string;
    deviceId: string;
    power: 'ON' | 'OFF';
    desiredVersion: number;
    status: 'SUCCESS' | 'FAILED';
  }): Promise<{ accepted: boolean; reason?: string }> {
    const db = this.db();
    if (ack.homeId !== this.homeId) {
      await this.writeSystemEvent('WARNING', 'COMMAND', 'INVALID_ACK_REJECTED', 'event.invalid_ack', {
        reason: 'HOME_MISMATCH',
        commandId: ack.commandId,
      });
      return { accepted: false, reason: 'HOME_MISMATCH' };
    }
    const base = `homes/${this.homeId}`;
    const cmdSnap = await db.ref(`${base}/commands/${ack.commandId}`).get();
    if (!cmdSnap.exists()) {
      await this.writeSystemEvent('WARNING', 'COMMAND', 'INVALID_ACK_REJECTED', 'event.invalid_ack', {
        reason: 'UNKNOWN_COMMAND',
        commandId: ack.commandId,
      });
      return { accepted: false, reason: 'UNKNOWN_COMMAND' };
    }
    const cmd = cmdSnap.val() as {
      commandId: string;
      deviceId: string;
      status: string;
      desiredVersion: number;
    };
    if (cmd.deviceId !== ack.deviceId) {
      await this.writeSystemEvent('WARNING', 'COMMAND', 'INVALID_ACK_REJECTED', 'event.invalid_ack', {
        reason: 'DEVICE_MISMATCH',
        commandId: ack.commandId,
      });
      return { accepted: false, reason: 'DEVICE_MISMATCH' };
    }
    if (cmd.desiredVersion !== ack.desiredVersion) {
      await this.writeSystemEvent('WARNING', 'COMMAND', 'INVALID_ACK_REJECTED', 'event.invalid_ack', {
        reason: 'VERSION_MISMATCH',
        commandId: ack.commandId,
      });
      return { accepted: false, reason: 'VERSION_MISMATCH' };
    }
    if (cmd.status === 'SUCCESS') {
      await this.writeSystemEvent(
        'INFO',
        'COMMAND',
        'DUPLICATE_ACK_IGNORED',
        'event.duplicate_ack_ignored',
        { commandId: ack.commandId }
      );
      return { accepted: false, reason: 'DUPLICATE_ACK' };
    }

    const devRef = db.ref(`${base}/devices/${ack.deviceId}`);
    const devSnap = await devRef.get();
    const devVal = devSnap.val() as { reportedState?: { ackVersion?: number } } | null;
    const currentAckVersion = Number(devVal?.reportedState?.ackVersion ?? 0);
    if (ack.desiredVersion < currentAckVersion) {
      await this.writeSystemEvent('WARNING', 'COMMAND', 'OUT_OF_ORDER_ACK', 'event.out_of_order_ack', {
        commandId: ack.commandId,
        desiredVersion: ack.desiredVersion,
        currentAckVersion,
      });
      return { accepted: false, reason: 'OUT_OF_ORDER_ACK' };
    }

    const now = Date.now();
    await devRef.update({
      reportedState: {
        power: ack.power,
        ackCommandId: ack.commandId,
        ackVersion: ack.desiredVersion,
        feedbackMode: 'OPEN_LOOP',
        reportedAt: now,
      },
      pendingCommandId: null,
      lastSeen: now,
      updatedAt: now,
    });
    if (cmd.status === 'PENDING' || cmd.status === 'SENT') {
      await db.ref(`${base}/commands/${ack.commandId}`).update({
        status: ack.status,
        ackedAt: now,
        resultState: { power: ack.power },
        updatedAt: now,
      });
    }
    return { accepted: true };
  }

  /** Publishes a validated simulated sensor telemetry reading to local RTDB Emulator (M04). */
  async publishSensorTelemetry(input: {
    tempC: number;
    humidityPct: number;
    motion: 'MOTION' | 'CLEAR';
    quality?: 'VALID' | 'INVALID';
  }): Promise<void> {
    const now = Date.now();
    const base = `homes/${this.homeId}`;
    const q = input.quality ?? 'VALID';
    await this.db()
      .ref(`${base}/sensors/sensor-temp-01`)
      .update({
        reading:
          q === 'VALID'
            ? { value: input.tempC, quality: 'VALID', measuredAt: now }
            : { quality: 'INVALID', measuredAt: now },
        lastSeen: now,
        updatedAt: now,
      });
    await this.db()
      .ref(`${base}/sensors/sensor-hum-01`)
      .update({
        reading:
          q === 'VALID'
            ? { value: input.humidityPct, quality: 'VALID', measuredAt: now }
            : { quality: 'INVALID', measuredAt: now },
        lastSeen: now,
        updatedAt: now,
      });
    await this.db()
      .ref(`${base}/sensors/sensor-pir-01`)
      .update({
        reading: { state: input.motion, quality: q, measuredAt: now },
        lastSeen: now,
        updatedAt: now,
      });
  }

  private async handleFaceRequest(req: {
    requestId: string;
    type: 'ENROLL' | 'SET_ACTIVE' | 'DELETE';
    faceUserId: string;
    active?: boolean;
  }): Promise<void> {
    const db = this.db();
    const base = `homes/${this.homeId}`;
    const reqRef = db.ref(`${base}/faceRequests/${req.requestId}`);
    const userRef = db.ref(`${base}/faceUsers/${req.faceUserId}`);

    if (this.ackDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.ackDelayMs));
    }
    const now = Date.now();

    if (req.type === 'ENROLL') {
      if (this.scenario === 'ENROLLMENT_FAILURE') {
        await reqRef.update({
          status: 'FAILED',
          failureReason: 'LOW_QUALITY',
          completedAt: now,
          confirmedBy: 'GATEWAY',
        });
        await userRef.update({
          status: 'ENROLLMENT_FAILED',
          pendingRequestId: null,
          updatedAt: now,
        });
        return;
      }

      await reqRef.update({
        status: 'COMPLETED',
        progress: { step: 'LOOK_STRAIGHT', collected: 5, target: 5 },
        completedAt: now,
        confirmedBy: 'GATEWAY',
      });
      await userRef.update({
        status: 'ACTIVE',
        sampleCount: 5,
        modelVersion: 'sim-cnn-arcface-int8-v0',
        enrolledAt: now,
        pendingRequestId: null,
        updatedAt: now,
      });
      return;
    }

    if (req.type === 'SET_ACTIVE') {
      await reqRef.update({
        status: 'COMPLETED',
        completedAt: now,
        confirmedBy: 'GATEWAY',
      });
      await userRef.update({
        status: req.active ? 'ACTIVE' : 'INACTIVE',
        pendingRequestId: null,
        updatedAt: now,
      });
      return;
    }

    if (req.type === 'DELETE') {
      await userRef.remove();
      await reqRef.update({
        status: 'COMPLETED',
        completedAt: now,
        confirmedBy: 'GATEWAY',
      });
    }
  }

  private async writeSystemEvent(
    level: 'INFO' | 'WARNING' | 'ERROR',
    category: 'CONNECTION' | 'COMMAND' | 'FACE' | 'SYSTEM',
    code: string,
    messageKey: string,
    params?: Record<string, string | number | boolean>
  ): Promise<void> {
    const eventId = makeEventId();
    const record: Record<string, unknown> = {
      eventId,
      ts: Date.now(),
      level,
      source: 'GATEWAY',
      category,
      code,
      messageKey,
      schemaVersion: 1,
    };
    if (params) record.params = params;

    if (this.eventBuffer.length >= MAX_EVENT_BUFFER) {
      this.eventBuffer.shift();
    }
    this.eventBuffer.push(record);

    await this.db().ref(`homes/${this.homeId}/systemEvents/${eventId}`).set(record);
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('tools/mock-gateway/index.ts');

if (isDirectRun) {
  const gw = new MockIotGateway();
  gw.start()
    .then(() => {
      console.log(`[MOCK-GW] Running in scenario=${gw.getScenario()} against local emulator.`);
    })
    .catch((err) => {
      console.error('[MOCK-GW FAILED]', err);
      process.exit(1);
    });

  const shutdown = () => {
    void gw.stop().finally(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
