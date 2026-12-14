import * as crypto from 'node:crypto';
import * as admin from 'firebase-admin';
import { HttpsError } from 'firebase-functions/v2/https';
import { ulid } from 'ulid';

export type UserRole = 'ADMIN' | 'MEMBER' | 'VIEWER';
export type MemberStatus = 'ACTIVE' | 'DISABLED' | 'INVITED';

export interface MemberDoc {
  uid: string;
  role: UserRole;
  status: MemberStatus;
  invitedBy?: string;
  createdAt: number;
  updatedAt: number;
  lastLoginAt?: number;
  schemaVersion: number;
}

export interface UserDoc {
  uid: string;
  displayName: string;
  email: string;
  locale: 'vi' | 'en';
  theme: 'light' | 'dark' | 'system';
  homeId: string;
  createdAt: number;
  schemaVersion: number;
}

export interface AuthContext {
  uid: string;
  homeId: string;
  role: UserRole;
  user: UserDoc;
  member: MemberDoc;
}

export const FORBIDDEN_BIOMETRIC_KEYS = new Set([
  'image',
  'photo',
  'embedding',
  'vector',
  'template',
  'facedata',
]);

let initialized = false;

export function getAdminApp(): admin.app.App {
  if (!initialized && admin.apps.length === 0) {
    const projectId =
      process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'demo-smart-home-iot';
    const databaseURL =
      process.env.FIREBASE_DATABASE_URL ||
      (process.env.FIREBASE_DATABASE_EMULATOR_HOST
        ? `http://${process.env.FIREBASE_DATABASE_EMULATOR_HOST}?ns=${projectId}-default-rtdb`
        : `http://127.0.0.1:9000?ns=${projectId}-default-rtdb`);
    admin.initializeApp({
      projectId,
      databaseURL,
    });
    initialized = true;
  }
  return admin.app();
}

export function getDb(): admin.database.Database {
  return getAdminApp().database();
}

export function getAuthAdmin(): admin.auth.Auth {
  return getAdminApp().auth();
}

export function newUlid(): string {
  return ulid();
}

export function computePayloadHash(payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload ?? null))
    .digest('hex');
}

export function assertNoBiometricKeys(value: unknown, path = '$'): void {
  if (value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (/^data:image\//i.test(value.trim())) {
      throw new HttpsError('invalid-argument', 'Embedded image payloads are strictly forbidden.', {
        errorCode: 'BIOMETRIC_DATA_FORBIDDEN',
        messageKey: 'error.biometric_forbidden',
        path,
      });
    }
    return;
  }
  if (typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertNoBiometricKeys(item, `${path}[${idx}]`));
    return;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_BIOMETRIC_KEYS.has(k.toLowerCase())) {
      throw new HttpsError('invalid-argument', `Biometric key "${k}" is strictly forbidden.`, {
        errorCode: 'BIOMETRIC_DATA_FORBIDDEN',
        messageKey: 'error.biometric_forbidden',
        path: `${path}.${k}`,
      });
    }
    assertNoBiometricKeys(v, `${path}.${k}`);
  }
}

export function assertPlainObject(value: unknown, label = 'payload'): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpsError('invalid-argument', `Expected object for ${label}.`, {
      errorCode: 'INVALID_ARGUMENT',
      messageKey: 'error.invalid_argument',
    });
  }
  return value as Record<string, unknown>;
}

export function assertAllowedKeys(obj: Record<string, unknown>, allowed: readonly string[]): void {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (!allowedSet.has(key)) {
      throw new HttpsError('invalid-argument', `Unexpected property "${key}".`, {
        errorCode: 'UNEXPECTED_PROPERTY',
        messageKey: 'error.invalid_argument',
        property: key,
      });
    }
  }
}

export async function writeAuditLog(
  homeId: string,
  entry: {
    actorUid: string;
    actorRole: UserRole | 'GATEWAY' | 'SYSTEM';
    action: string;
    targetType: string;
    targetId: string;
    outcome: 'SUCCESS' | 'DENIED' | 'FAILED';
    requestId?: string;
    details?: Record<string, string | number | boolean>;
  }
): Promise<string> {
  const auditId = newUlid();
  const ts = Date.now();
  const record: Record<string, unknown> = {
    auditId,
    ts,
    actorUid: entry.actorUid,
    actorRole: entry.actorRole,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    outcome: entry.outcome,
    schemaVersion: 1,
  };
  if (entry.requestId) record.requestId = entry.requestId;
  if (entry.details) record.details = entry.details;

  await getDb().ref(`homes/${homeId}/auditLogs/${auditId}`).set(record);
  return auditId;
}

export async function writeSystemEvent(
  homeId: string,
  entry: {
    level: 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'SECURITY';
    source: 'FUNCTION' | 'GATEWAY' | 'NODE' | 'WEB';
    category: 'CONNECTION' | 'COMMAND' | 'FACE' | 'ACCESS' | 'AUTOMATION' | 'SYSTEM';
    code: string;
    messageKey: string;
    params?: Record<string, string | number | boolean>;
  }
): Promise<string> {
  const eventId = newUlid();
  const ts = Date.now();
  const record: Record<string, unknown> = {
    eventId,
    ts,
    level: entry.level,
    source: entry.source,
    category: entry.category,
    code: entry.code,
    messageKey: entry.messageKey,
    schemaVersion: 1,
  };
  if (entry.params) record.params = entry.params;
  await getDb().ref(`homes/${homeId}/systemEvents/${eventId}`).set(record);
  return eventId;
}

export async function createNotification(
  homeId: string,
  uid: string,
  entry: {
    type:
      | 'SECURITY_ALERT'
      | 'UNKNOWN_PERSON'
      | 'DEVICE_OFFLINE'
      | 'GATEWAY_OFFLINE'
      | 'COMMAND_FAILED'
      | 'FACE_REQUEST_RESULT'
      | 'SYSTEM_WARNING';
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    titleKey: string;
    bodyKey: string;
    params?: Record<string, string | number | boolean>;
    refType?: string;
    refId?: string;
  }
): Promise<string> {
  const notificationId = newUlid();
  const record: Record<string, unknown> = {
    notificationId,
    type: entry.type,
    severity: entry.severity,
    titleKey: entry.titleKey,
    bodyKey: entry.bodyKey,
    createdAt: Date.now(),
    read: false,
    schemaVersion: 1,
  };
  if (entry.params) record.params = entry.params;
  if (entry.refType) record.refType = entry.refType;
  if (entry.refId) record.refId = entry.refId;
  await getDb().ref(`homes/${homeId}/notifications/${uid}/${notificationId}`).set(record);
  return notificationId;
}

/**
 * Backend-authoritative authentication & RBAC check (SEC-001, ADR-011).
 * Never trusts client-supplied roles or stale custom claims alone; always re-reads
 * `/users/{uid}` and `/homes/{homeId}/members/{uid}`.
 */
export async function requireAuthAndRole(
  auth: { uid: string } | undefined,
  allowedRoles: readonly UserRole[],
  auditAction?: string
): Promise<AuthContext> {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.', {
      errorCode: 'UNAUTHENTICATED',
      messageKey: 'error.unauthenticated',
    });
  }

  const db = getDb();
  const userSnap = await db.ref(`users/${auth.uid}`).get();
  if (!userSnap.exists()) {
    throw new HttpsError('permission-denied', 'User profile is not provisioned for any home.', {
      errorCode: 'HOME_NOT_ASSIGNED',
      messageKey: 'error.home_not_assigned',
    });
  }
  const user = userSnap.val() as UserDoc;
  if (!user.homeId) {
    throw new HttpsError('permission-denied', 'User has no assigned home.', {
      errorCode: 'HOME_NOT_ASSIGNED',
      messageKey: 'error.home_not_assigned',
    });
  }

  const memberSnap = await db.ref(`homes/${user.homeId}/members/${auth.uid}`).get();
  if (!memberSnap.exists()) {
    throw new HttpsError('permission-denied', 'User is not a member of this home.', {
      errorCode: 'NOT_A_MEMBER',
      messageKey: 'error.not_a_member',
    });
  }
  const member = memberSnap.val() as MemberDoc;

  if (member.status !== 'ACTIVE') {
    await writeAuditLog(user.homeId, {
      actorUid: auth.uid,
      actorRole: member.role,
      action: auditAction || 'ACCESS_DENIED',
      targetType: 'member',
      targetId: auth.uid,
      outcome: 'DENIED',
      details: { reason: `STATUS_${member.status}` },
    });
    throw new HttpsError('permission-denied', 'Account membership is disabled or inactive.', {
      errorCode: 'MEMBER_DISABLED',
      messageKey: 'error.member_disabled',
    });
  }

  if (!allowedRoles.includes(member.role)) {
    await writeAuditLog(user.homeId, {
      actorUid: auth.uid,
      actorRole: member.role,
      action: auditAction || 'ROLE_DENIED',
      targetType: 'authorization',
      targetId: auditAction || 'operation',
      outcome: 'DENIED',
      details: { requiredRoles: allowedRoles.join(',') },
    });
    throw new HttpsError(
      'permission-denied',
      `Role ${member.role} is not permitted for this operation.`,
      {
        errorCode: 'FORBIDDEN_ROLE',
        messageKey: 'error.forbidden_role',
      }
    );
  }

  return {
    uid: auth.uid,
    homeId: user.homeId,
    role: member.role,
    user,
    member,
  };
}

export interface IdempotencyResult<T> {
  hit: boolean;
  cached?: T;
}

export async function checkIdempotency<T>(
  homeId: string,
  operation: string,
  clientRequestId: string | undefined,
  payloadHash: string
): Promise<IdempotencyResult<T>> {
  if (!clientRequestId) return { hit: false };
  const safeKey = clientRequestId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const snap = await getDb().ref(`homes/${homeId}/idempotency/${operation}_${safeKey}`).get();
  if (!snap.exists()) return { hit: false };
  const existing = snap.val() as { payloadHash: string; response: T };
  if (existing.payloadHash !== payloadHash) {
    throw new HttpsError(
      'already-exists',
      'clientRequestId was already used with a different payload.',
      {
        errorCode: 'IDEMPOTENCY_CONFLICT',
        messageKey: 'error.idempotency_conflict',
      }
    );
  }
  return { hit: true, cached: existing.response };
}

export async function saveIdempotency<T>(
  homeId: string,
  operation: string,
  clientRequestId: string | undefined,
  payloadHash: string,
  response: T
): Promise<void> {
  if (!clientRequestId) return;
  const safeKey = clientRequestId.replace(/[^a-zA-Z0-9_-]/g, '_');
  await getDb().ref(`homes/${homeId}/idempotency/${operation}_${safeKey}`).set({
    payloadHash,
    response,
    createdAt: Date.now(),
  });
}
