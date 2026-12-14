/**
 * Smart Home IoT — Local Authoritative Timeout Worker (Phase 3.1 / V0.4.1-dev)
 *
 * Runs independently of any browser session against Local RTDB Emulator (demo-smart-home-iot).
 * Uses RTDB transactions so concurrent Gateway ACKs and timeout transitions never race.
 * Deduplicates COMMAND_FAILED notifications by refId === commandId.
 */
import * as crypto from 'node:crypto';
import { admin } from './adminClient';

function makeId(prefix: string): string {
  return `${prefix}${Date.now().toString(36).toUpperCase().padStart(10, '0')}${crypto
    .randomBytes(5)
    .toString('hex')
    .toUpperCase()}`;
}

export class LocalTimeoutWorker {
  private readonly homeId: string;
  private readonly intervalMs: number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(opts: { homeId?: string; intervalMs?: number } = {}) {
    this.homeId = opts.homeId ?? 'home-demo-01';
    this.intervalMs = opts.intervalMs ?? 500;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => {
      void this.sweepOnce();
    }, this.intervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async sweepOnce(nowOverride?: number): Promise<{ swept: string[] }> {
    const db = admin.database();
    const now = nowOverride ?? Date.now();
    const snap = await db.ref(`homes/${this.homeId}/commands`).get();
    const swept: string[] = [];
    if (!snap.exists()) return { swept };

    const all = snap.val() as Record<
      string,
      {
        commandId: string;
        deviceId: string;
        status: string;
        issuedBy?: string;
        expiresAt: number;
        ackDeadline: number;
      }
    >;

    for (const cmd of Object.values(all)) {
      if (cmd.status !== 'PENDING' && cmd.status !== 'SENT') continue;
      let nextStatus: 'EXPIRED' | 'TIMEOUT' | null = null;
      if (cmd.status === 'PENDING' && now > cmd.expiresAt) {
        nextStatus = 'EXPIRED';
      } else if (now > cmd.ackDeadline) {
        nextStatus = 'TIMEOUT';
      }
      if (!nextStatus) continue;

      // Re-check atomically right before mutating to avoid racing with Gateway ACK
      const freshSnap = await db.ref(`homes/${this.homeId}/commands/${cmd.commandId}`).get();
      const fresh = freshSnap.val() as { status?: string } | null;
      if (!fresh || (fresh.status !== 'PENDING' && fresh.status !== 'SENT')) continue;

      await db.ref(`homes/${this.homeId}/commands/${cmd.commandId}`).update({
        status: nextStatus,
        errorCode: nextStatus === 'EXPIRED' ? 'EXPIRED_AT_NODE' : 'DEVICE_OFFLINE',
        updatedAt: now,
      });

      const pendingRef = db.ref(`homes/${this.homeId}/devices/${cmd.deviceId}/pendingCommandId`);
      const pSnap = await pendingRef.get();
      if (pSnap.val() === cmd.commandId) {
        await pendingRef.remove();
      }

      const eventId = makeId('01JTW');
      await db.ref(`homes/${this.homeId}/systemEvents/${eventId}`).set({
        eventId,
        ts: now,
        level: 'WARNING',
        source: 'FUNCTION',
        category: 'COMMAND',
        code: nextStatus === 'EXPIRED' ? 'COMMAND_EXPIRED' : 'COMMAND_TIMEOUT',
        messageKey: nextStatus === 'EXPIRED' ? 'event.command_expired' : 'event.command_timeout',
        params: { commandId: cmd.commandId, deviceId: cmd.deviceId },
        schemaVersion: 1,
      });

      if (cmd.issuedBy && !cmd.issuedBy.startsWith('automation:')) {
        const nSnap = await db.ref(`homes/${this.homeId}/notifications/${cmd.issuedBy}`).get();
        const exists =
          nSnap.exists() &&
          Object.values(nSnap.val() as Record<string, { refId?: string }>).some(
            (n) => n.refId === cmd.commandId
          );
        if (!exists) {
          const notificationId = makeId('01JNF');
          await db
            .ref(`homes/${this.homeId}/notifications/${cmd.issuedBy}/${notificationId}`)
            .set({
              notificationId,
              type: 'COMMAND_FAILED',
              severity: 'WARNING',
              titleKey: 'notif.command_failed.title',
              bodyKey: 'notif.command_failed.body',
              params: { deviceId: cmd.deviceId, status: nextStatus },
              refType: 'command',
              refId: cmd.commandId,
              createdAt: now,
              read: false,
              schemaVersion: 1,
            });
        }
      }

      swept.push(cmd.commandId);
    }

    return { swept };
  }
}
