import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { onValue, ref, update, type Unsubscribe } from 'firebase/database';
import { httpsCallable } from 'firebase/functions';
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
import type {
  AppDataSnapshot,
  AuthController,
  AuthSessionState,
  DataProvider,
  FaceDataSnapshot,
  SimulatedMemberView,
} from '@/domain/contracts/providers';
import type { FirebaseClientHandles } from './firebaseApp';

export type FirebaseAuthState = AuthSessionState;

const DEFAULT_HOME: HomeProfile = {
  homeId: 'home-demo-01',
  name: 'Smart Home Lab (Emulator)',
  timezone: 'Asia/Ho_Chi_Minh',
  settings: {
    staleSeconds: 30,
    commandTtlMs: 15000,
    ackDeadlineMs: 10000,
    telemetryIntervalS: 10,
  },
  createdAt: Date.now(),
  schemaVersion: 1,
};

const DEFAULT_USER: UserProfile = {
  uid: '',
  displayName: '',
  email: '',
  locale: 'vi',
  theme: 'system',
  homeId: 'home-demo-01',
  createdAt: Date.now(),
  schemaVersion: 1,
};

const DEFAULT_MEMBER: MemberRecord = {
  uid: '',
  role: 'VIEWER',
  status: 'DISABLED',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  schemaVersion: 1,
};

const DEFAULT_DIAGNOSTICS: SystemDiagnostics = {
  gateway: {
    gatewayId: 'gw-pi3b-sim-01',
    status: 'UNKNOWN',
    lastSeen: 0,
    updatedAt: 0,
    schemaVersion: 1,
  },
  faceService: {
    state: 'UNKNOWN',
    activeUsers: 0,
    updatedAt: 0,
    schemaVersion: 1,
  },
  nodes: {},
};

function valuesOf<T>(map: Record<string, T> | null | undefined): T[] {
  if (!map || typeof map !== 'object') return [];
  return Object.values(map);
}

function parseHourlyTelemetry(
  hourlyRoot: Record<
    string,
    Record<string, { min: number; max: number; avg: number; count: number }>
  > | null
): TelemetryPoint[] {
  if (!hourlyRoot) return [];
  const tempBuckets = hourlyRoot['sensor-temp-01'] ?? {};
  const humBuckets = hourlyRoot['sensor-hum-01'] ?? {};
  const keys = Array.from(
    new Set([...Object.keys(tempBuckets), ...Object.keys(humBuckets)])
  ).sort();
  return keys.map((bucket) => {
    const year = Number(bucket.slice(0, 4));
    const month = Number(bucket.slice(4, 6)) - 1;
    const day = Number(bucket.slice(6, 8));
    const hour = Number(bucket.slice(8, 10));
    const ts = Date.UTC(year, month, day, hour, 0, 0);
    return {
      ts,
      ...(tempBuckets[bucket] ? { temperatureC: tempBuckets[bucket].avg } : {}),
      ...(humBuckets[bucket] ? { humidityPct: humBuckets[bucket].avg } : {}),
      motionCount: 0,
    };
  });
}

export class FirebaseDataProvider implements DataProvider, AuthController {
  readonly mode = 'firebase' as const;
  readonly isSimulated = false;

  private readonly handles: FirebaseClientHandles;
  private readonly listeners = new Set<() => void>();
  private readonly faceListeners = new Set<() => void>();
  private readonly authListeners = new Set<() => void>();
  private rtdbUnsubs: Unsubscribe[] = [];
  private authUnsub: Unsubscribe | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private activeHomeId: string | null = null;

  private authState: FirebaseAuthState = {
    status: 'loading',
    uid: null,
    email: null,
    errorCode: null,
    errorMessage: null,
    connected: false,
  };

  private snapshot: AppDataSnapshot = {
    nowMs: Date.now(),
    home: DEFAULT_HOME,
    user: DEFAULT_USER,
    member: DEFAULT_MEMBER,
    devices: [],
    sensors: [],
    telemetrySeries: [],
    commands: [],
    diagnostics: DEFAULT_DIAGNOSTICS,
    notifications: [],
    automations: [],
    members: [],
    auditLogs: [],
    systemEvents: [],
  };

  private faceSnapshot: FaceDataSnapshot = {
    faceUsers: [],
    faceRequests: [],
    accessEvents: [],
    faceService: DEFAULT_DIAGNOSTICS.faceService,
    cooldownActive: false,
  };

  constructor(handles: FirebaseClientHandles) {
    this.handles = handles;
    this.startAuthListener();
    this.clockTimer = setInterval(() => {
      if (this.authState.status === 'authenticated') {
        this.snapshot = { ...this.snapshot, nowMs: Date.now() };
        this.emitData();
      }
    }, 5000);
  }

  private emitData(): void {
    this.listeners.forEach((cb) => cb());
  }

  private emitFace(): void {
    this.faceListeners.forEach((cb) => cb());
  }

  private emitAuth(): void {
    this.authListeners.forEach((cb) => cb());
  }

  private detachRtdbListeners(): void {
    for (const unsub of this.rtdbUnsubs) {
      try {
        unsub();
      } catch {
        // ignore
      }
    }
    this.rtdbUnsubs = [];
    this.activeHomeId = null;
  }

  private resetSnapshots(): void {
    this.snapshot = {
      nowMs: Date.now(),
      home: DEFAULT_HOME,
      user: DEFAULT_USER,
      member: DEFAULT_MEMBER,
      devices: [],
      sensors: [],
      telemetrySeries: [],
      commands: [],
      diagnostics: DEFAULT_DIAGNOSTICS,
      notifications: [],
      automations: [],
      members: [],
      auditLogs: [],
      systemEvents: [],
    };
    this.faceSnapshot = {
      faceUsers: [],
      faceRequests: [],
      accessEvents: [],
      faceService: DEFAULT_DIAGNOSTICS.faceService,
      cooldownActive: false,
    };
    this.emitData();
    this.emitFace();
  }

  private startAuthListener(): void {
    const connRef = ref(this.handles.database, '.info/connected');
    onValue(connRef, (snap) => {
      this.authState = { ...this.authState, connected: Boolean(snap.val()) };
      this.emitAuth();
    });

    this.authUnsub = onAuthStateChanged(this.handles.auth, (fbUser) => {
      void this.handleAuthChanged(fbUser);
    });
  }

  private async handleAuthChanged(fbUser: FirebaseUser | null): Promise<void> {
    this.detachRtdbListeners();

    if (!fbUser) {
      this.authState = {
        ...this.authState,
        status: 'unauthenticated',
        uid: null,
        email: null,
        errorCode: null,
        errorMessage: null,
      };
      this.resetSnapshots();
      this.emitAuth();
      return;
    }

    this.authState = {
      ...this.authState,
      status: 'loading',
      uid: fbUser.uid,
      email: fbUser.email,
      errorCode: null,
      errorMessage: null,
    };
    this.emitAuth();

    try {
      const getMySession = httpsCallable<
        Record<string, never>,
        { ok: boolean; data: { profile: UserProfile; member: MemberRecord; home: HomeProfile } }
      >(this.handles.functions, 'getMySession');

      const res = await getMySession({});
      const { profile, member, home } = res.data.data;

      // Refresh ID token so updated custom claims are active for RTDB Rules
      await fbUser.getIdToken(true);

      this.activeHomeId = home.homeId;
      this.snapshot = {
        ...this.snapshot,
        nowMs: Date.now(),
        home,
        user: profile,
        member,
      };
      this.authState = {
        ...this.authState,
        status: 'authenticated',
        uid: fbUser.uid,
        email: fbUser.email,
        errorCode: null,
        errorMessage: null,
      };

      this.attachHomeListeners(home.homeId, fbUser.uid, member.role);
      if (member.role === 'ADMIN') {
        void this.refreshMembersList();
      }
      this.emitAuth();
      this.emitData();
    } catch (err: unknown) {
      const errorObj = err as { code?: string; message?: string; details?: { errorCode?: string } };
      this.authState = {
        ...this.authState,
        status: 'error',
        uid: fbUser.uid,
        email: fbUser.email,
        errorCode: errorObj.details?.errorCode ?? errorObj.code ?? 'SESSION_ERROR',
        errorMessage: errorObj.message ?? 'Failed to initialize backend session.',
      };
      this.resetSnapshots();
      this.emitAuth();
    }
  }

  private attachHomeListeners(homeId: string, uid: string, role: UserRole): void {
    const db = this.handles.database;
    const add = (path: string, handler: (val: unknown) => void) => {
      const unsub = onValue(
        ref(db, path),
        (snap) => {
          handler(snap.val());
        },
        () => {
          // Permission-denied paths for lower roles are safely ignored
        }
      );
      this.rtdbUnsubs.push(unsub);
    };

    add(`homes/${homeId}/members/${uid}`, (val) => {
      const m = val as MemberRecord | null;
      if (!m || m.status !== 'ACTIVE') {
        this.detachRtdbListeners();
        this.resetSnapshots();
        this.authState = {
          ...this.authState,
          status: 'error',
          errorCode: 'MEMBER_REVOKED',
          errorMessage: 'Home membership has been revoked or deactivated.',
        };
        this.emitAuth();
        return;
      }
      if (m.role !== this.snapshot.member.role) {
        this.snapshot = { ...this.snapshot, member: m, nowMs: Date.now() };
        this.emitData();
      }
    });

    add(`homes/${homeId}/profile`, (val) => {
      if (val) {
        this.snapshot = { ...this.snapshot, home: val as HomeProfile, nowMs: Date.now() };
        this.emitData();
      }
    });

    add(`homes/${homeId}/devices`, (val) => {
      const devices = valuesOf<DeviceEntity>(val as Record<string, DeviceEntity>).sort((a, b) =>
        a.deviceId.localeCompare(b.deviceId)
      );
      this.snapshot = { ...this.snapshot, devices, nowMs: Date.now() };
      this.emitData();
    });

    add(`homes/${homeId}/sensors`, (val) => {
      const sensors = valuesOf<SensorEntity>(val as Record<string, SensorEntity>).sort((a, b) =>
        a.sensorId.localeCompare(b.sensorId)
      );
      this.snapshot = { ...this.snapshot, sensors, nowMs: Date.now() };
      this.emitData();
    });

    add(`homes/${homeId}/telemetryHistory/hourly`, (val) => {
      const telemetrySeries = parseHourlyTelemetry(
        val as Record<
          string,
          Record<string, { min: number; max: number; avg: number; count: number }>
        > | null
      );
      this.snapshot = { ...this.snapshot, telemetrySeries, nowMs: Date.now() };
      this.emitData();
    });

    add(`homes/${homeId}/system`, (val) => {
      const sys = (val ?? {}) as {
        gateway?: SystemDiagnostics['gateway'];
        faceService?: FaceServiceDiagnostics;
        nodes?: Record<string, SystemDiagnostics['nodes'][number]>;
      };
      const faceService = sys.faceService ?? DEFAULT_DIAGNOSTICS.faceService;
      this.snapshot = {
        ...this.snapshot,
        diagnostics: {
          gateway: sys.gateway ?? DEFAULT_DIAGNOSTICS.gateway,
          faceService,
          nodes: sys.nodes ?? {},
        },
        nowMs: Date.now(),
      };
      this.faceSnapshot = { ...this.faceSnapshot, faceService };
      this.emitData();
      this.emitFace();
    });

    add(`homes/${homeId}/notifications/${uid}`, (val) => {
      const notifications = valuesOf<NotificationEntity>(
        val as Record<string, NotificationEntity>
      ).sort((a, b) => b.createdAt - a.createdAt);
      this.snapshot = { ...this.snapshot, notifications, nowMs: Date.now() };
      this.emitData();
    });

    if (role === 'ADMIN' || role === 'MEMBER') {
      add(`homes/${homeId}/automation`, (val) => {
        const automations = valuesOf<AutomationRuleEntity>(
          val as Record<string, AutomationRuleEntity>
        ).sort((a, b) => b.priority - a.priority);
        this.snapshot = { ...this.snapshot, automations, nowMs: Date.now() };
        this.emitData();
      });

      add(`homes/${homeId}/faceUsers`, (val) => {
        const faceUsers = valuesOf<FaceUserEntity>(val as Record<string, FaceUserEntity>).sort(
          (a, b) => b.createdAt - a.createdAt
        );
        this.faceSnapshot = { ...this.faceSnapshot, faceUsers };
        this.emitFace();
      });

      add(`homes/${homeId}/accessEvents`, (val) => {
        const accessEvents = valuesOf<AccessEventEntity>(
          val as Record<string, AccessEventEntity>
        ).sort((a, b) => b.ts - a.ts);
        this.faceSnapshot = { ...this.faceSnapshot, accessEvents };
        this.emitFace();
      });
    }

    if (role === 'ADMIN') {
      add(`homes/${homeId}/commands`, (val) => {
        const commands = valuesOf<CommandEntity>(val as Record<string, CommandEntity>).sort(
          (a, b) => b.issuedAt - a.issuedAt
        );
        this.snapshot = { ...this.snapshot, commands, nowMs: Date.now() };
        this.emitData();
      });

      add(`homes/${homeId}/faceRequests`, (val) => {
        const faceRequests = valuesOf<FaceRequestEntity>(
          val as Record<string, FaceRequestEntity>
        ).sort((a, b) => b.createdAt - a.createdAt);
        this.faceSnapshot = { ...this.faceSnapshot, faceRequests };
        this.emitFace();
      });

      add(`homes/${homeId}/auditLogs`, (val) => {
        const auditLogs = valuesOf<AuditLogEntity>(val as Record<string, AuditLogEntity>).sort(
          (a, b) => b.ts - a.ts
        );
        this.snapshot = { ...this.snapshot, auditLogs, nowMs: Date.now() };
        this.emitData();
      });

      add(`homes/${homeId}/systemEvents`, (val) => {
        const systemEvents = valuesOf<SystemEventEntity>(
          val as Record<string, SystemEventEntity>
        ).sort((a, b) => b.ts - a.ts);
        this.snapshot = { ...this.snapshot, systemEvents, nowMs: Date.now() };
        this.emitData();
      });

      add(`homes/${homeId}/members`, () => {
        void this.refreshMembersList();
      });
    }
  }

  private async refreshMembersList(): Promise<void> {
    try {
      const fn = httpsCallable<Record<string, never>, { ok: boolean; data: SimulatedMemberView[] }>(
        this.handles.functions,
        'listHomeMembers'
      );
      const res = await fn({});
      this.snapshot = { ...this.snapshot, members: res.data.data };
      this.emitData();
    } catch {
      // ignore if non-admin
    }
  }

  // --- Auth API for UI ---
  subscribeAuth(listener: () => void): () => void {
    this.authListeners.add(listener);
    return () => this.authListeners.delete(listener);
  }

  getAuthState(): FirebaseAuthState {
    return this.authState;
  }

  async signIn(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.handles.auth, email.trim(), password);
  }

  async signOut(): Promise<void> {
    this.detachRtdbListeners();
    await fbSignOut(this.handles.auth);
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(this.handles.auth, email.trim());
  }

  dispose(): void {
    this.detachRtdbListeners();
    if (this.authUnsub) this.authUnsub();
    if (this.clockTimer) clearInterval(this.clockTimer);
  }

  // --- Face snapshot helpers (consumed by FirebaseFaceServiceProvider) ---
  subscribeFace(listener: () => void): () => void {
    this.faceListeners.add(listener);
    return () => this.faceListeners.delete(listener);
  }

  getFaceSnapshot(): FaceDataSnapshot {
    return this.faceSnapshot;
  }

  getFunctionsHandle() {
    return this.handles.functions;
  }

  // --- DataProvider contract ---
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot(): AppDataSnapshot {
    return this.snapshot;
  }

  async getHomeProfile(): Promise<HomeProfile> {
    return this.snapshot.home;
  }

  async getCurrentUser(): Promise<{ profile: UserProfile; member: MemberRecord }> {
    return { profile: this.snapshot.user, member: this.snapshot.member };
  }

  async getDevices(): Promise<DeviceEntity[]> {
    return this.snapshot.devices;
  }

  async getDeviceById(deviceId: string): Promise<DeviceEntity | undefined> {
    return this.snapshot.devices.find((d) => d.deviceId === deviceId);
  }

  async getSensors(): Promise<SensorEntity[]> {
    return this.snapshot.sensors;
  }

  async getTelemetrySeries(hours: number): Promise<TelemetryPoint[]> {
    return this.snapshot.telemetrySeries.slice(-hours);
  }

  async getCommands(deviceId?: string): Promise<CommandEntity[]> {
    return deviceId
      ? this.snapshot.commands.filter((c) => c.deviceId === deviceId)
      : this.snapshot.commands;
  }

  async sendDeviceCommand(input: {
    deviceId: string;
    power: PowerState;
    clientRequestId: string;
    actorRole?: UserRole;
  }): Promise<CommandEntity> {
    const fn = httpsCallable<
      { deviceId: string; action: 'SET_POWER'; power: PowerState; clientRequestId: string },
      { ok: boolean; data: CommandEntity }
    >(this.handles.functions, 'sendDeviceCommand');

    const res = await fn({
      deviceId: input.deviceId,
      action: 'SET_POWER',
      power: input.power,
      clientRequestId: input.clientRequestId,
    });
    return res.data.data;
  }

  async getSystemDiagnostics(): Promise<SystemDiagnostics> {
    return this.snapshot.diagnostics;
  }

  async getNotifications(): Promise<NotificationEntity[]> {
    return this.snapshot.notifications;
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    if (!this.activeHomeId || !this.authState.uid) return;
    await update(
      ref(
        this.handles.database,
        `homes/${this.activeHomeId}/notifications/${this.authState.uid}/${notificationId}`
      ),
      { read: true, readAt: Date.now() }
    );
  }

  async markAllNotificationsRead(): Promise<void> {
    if (!this.activeHomeId || !this.authState.uid) return;
    const now = Date.now();
    await Promise.all(
      this.snapshot.notifications
        .filter((n) => !n.read)
        .map((n) =>
          update(
            ref(
              this.handles.database,
              `homes/${this.activeHomeId}/notifications/${this.authState.uid}/${n.notificationId}`
            ),
            { read: true, readAt: now }
          )
        )
    );
  }

  async getAutomations(): Promise<AutomationRuleEntity[]> {
    return this.snapshot.automations;
  }

  async upsertAutomation(
    rule: Omit<AutomationRuleEntity, 'ruleId' | 'createdBy' | 'updatedAt' | 'schemaVersion'> & {
      ruleId?: string;
    }
  ): Promise<void> {
    const fn = httpsCallable(this.handles.functions, 'upsertAutomation');
    await fn(rule);
  }

  async deleteAutomation(ruleId: string): Promise<void> {
    const fn = httpsCallable(this.handles.functions, 'deleteAutomation');
    await fn({ ruleId });
  }

  async getMembers(): Promise<MemberRecord[]> {
    return this.snapshot.members.map((m) => m.member);
  }

  async upsertMember(input: {
    uid?: string;
    displayName: string;
    email: string;
    role: UserRole;
    actorRole: UserRole;
  }): Promise<void> {
    const fn = httpsCallable(this.handles.functions, 'upsertMember');
    await fn({
      uid: input.uid,
      displayName: input.displayName,
      email: input.email,
      role: input.role,
    });
    await this.refreshMembersList();
  }

  async toggleMemberStatus(uid: string): Promise<void> {
    const fn = httpsCallable(this.handles.functions, 'toggleMemberStatus');
    await fn({ uid });
    await this.refreshMembersList();
  }

  async updateUserProfile(displayName: string): Promise<void> {
    if (!this.authState.uid) return;
    const trimmed = displayName.trim();
    if (!trimmed) return;
    await update(ref(this.handles.database, `users/${this.authState.uid}`), {
      displayName: trimmed,
    });
    this.snapshot = {
      ...this.snapshot,
      user: { ...this.snapshot.user, displayName: trimmed },
    };
    this.emitData();
  }

  async getAuditLogs(): Promise<AuditLogEntity[]> {
    return this.snapshot.auditLogs;
  }

  async getSystemEvents(): Promise<SystemEventEntity[]> {
    return this.snapshot.systemEvents;
  }
}
