import * as crypto from 'node:crypto';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import {
  assertAllowedKeys,
  assertNoBiometricKeys,
  assertPlainObject,
  checkIdempotency,
  computePayloadHash,
  createNotification,
  getAuthAdmin,
  getDb,
  newUlid,
  requireAuthAndRole,
  saveIdempotency,
  writeAuditLog,
  writeSystemEvent,
  type MemberDoc,
  type UserDoc,
  type UserRole,
} from './shared';

const REGION = 'us-central1';

// ---------------------------------------------------------------------------
// OP-AUTH-001: getMySession
// ---------------------------------------------------------------------------
export const getMySession = onCall({ region: REGION }, async (request) => {
  const ctx = await requireAuthAndRole(request.auth, ['ADMIN', 'MEMBER', 'VIEWER'], 'GET_SESSION');
  const db = getDb();
  const now = Date.now();

  const homeSnap = await db.ref(`homes/${ctx.homeId}/profile`).get();
  if (!homeSnap.exists()) {
    throw new HttpsError('not-found', 'Home profile not found.', {
      errorCode: 'HOME_NOT_FOUND',
      messageKey: 'error.home_not_found',
    });
  }

  await db.ref(`homes/${ctx.homeId}/members/${ctx.uid}/lastLoginAt`).set(now);
  await getAuthAdmin().setCustomUserClaims(ctx.uid, {
    homeId: ctx.homeId,
    role: ctx.role,
  });

  return {
    ok: true,
    data: {
      profile: ctx.user,
      member: { ...ctx.member, lastLoginAt: now },
      home: homeSnap.val(),
    },
  };
});

// ---------------------------------------------------------------------------
// OP-AUTH-002: revokeMySessions
// ---------------------------------------------------------------------------
export const revokeMySessions = onCall({ region: REGION }, async (request) => {
  const ctx = await requireAuthAndRole(
    request.auth,
    ['ADMIN', 'MEMBER', 'VIEWER'],
    'REVOKE_MY_SESSIONS'
  );
  await getAuthAdmin().revokeRefreshTokens(ctx.uid);
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'SESSION_REVOKED',
    targetType: 'user',
    targetId: ctx.uid,
    outcome: 'SUCCESS',
  });
  return { ok: true, data: { revokedAt: Date.now() } };
});

// ---------------------------------------------------------------------------
// OP-CMD-001: sendDeviceCommand (ADR-016: 15s TTL / 10s ackDeadline, ADR-017: offline fail-fast)
// ---------------------------------------------------------------------------
export const sendDeviceCommand = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'sendDeviceCommand');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['deviceId', 'action', 'power', 'clientRequestId']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN', 'MEMBER'], 'COMMAND_ISSUED');

  const deviceId = typeof payload.deviceId === 'string' ? payload.deviceId.trim() : '';
  const action = payload.action === undefined ? 'SET_POWER' : payload.action;
  const power = payload.power;
  const clientRequestId =
    typeof payload.clientRequestId === 'string' && payload.clientRequestId.length > 0
      ? payload.clientRequestId
      : undefined;

  if (!deviceId || (power !== 'ON' && power !== 'OFF') || action !== 'SET_POWER') {
    throw new HttpsError('invalid-argument', 'Invalid device command parameters.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  // Hard security rule (SYS-FR-017, SEC-007): No remote door unlock in MVP
  if (deviceId === 'door-01' || deviceId.toLowerCase().includes('door')) {
    await writeAuditLog(ctx.homeId, {
      actorUid: ctx.uid,
      actorRole: ctx.role,
      action: 'REMOTE_DOOR_UNLOCK_BLOCKED',
      targetType: 'device',
      targetId: deviceId,
      outcome: 'DENIED',
      requestId: clientRequestId,
    });
    throw new HttpsError(
      'failed-precondition',
      'Remote door unlock is strictly prohibited in MVP.',
      {
        errorCode: 'REMOTE_DOOR_UNLOCK_PROHIBITED',
        messageKey: 'error.remote_door_prohibited',
      }
    );
  }

  const payloadHash = computePayloadHash({ deviceId, action, power });
  const idem = await checkIdempotency<Record<string, unknown>>(
    ctx.homeId,
    'sendDeviceCommand',
    clientRequestId,
    payloadHash
  );
  if (idem.hit && idem.cached) {
    return { ok: true, data: idem.cached };
  }

  const db = getDb();
  const [deviceSnap, gatewaySnap, homeSnap] = await Promise.all([
    db.ref(`homes/${ctx.homeId}/devices/${deviceId}`).get(),
    db.ref(`homes/${ctx.homeId}/system/gateway`).get(),
    db.ref(`homes/${ctx.homeId}/profile`).get(),
  ]);

  if (!deviceSnap.exists()) {
    throw new HttpsError('not-found', `Device "${deviceId}" not found.`, {
      errorCode: 'DEVICE_NOT_FOUND',
      messageKey: 'error.device_not_found',
    });
  }

  const device = deviceSnap.val() as {
    deviceId: string;
    type: string;
    controllable: boolean;
    connection: string;
    desiredState?: { version?: number };
  };

  if (device.type === 'DOOR_LOCK' || !device.controllable) {
    await writeAuditLog(ctx.homeId, {
      actorUid: ctx.uid,
      actorRole: ctx.role,
      action: 'UNCONTROLLABLE_DEVICE_BLOCKED',
      targetType: 'device',
      targetId: deviceId,
      outcome: 'DENIED',
      requestId: clientRequestId,
    });
    throw new HttpsError('failed-precondition', 'Target device is not remotely controllable.', {
      errorCode: 'REMOTE_DOOR_UNLOCK_PROHIBITED',
      messageKey: 'error.device_not_controllable',
    });
  }

  const gatewayStatus = gatewaySnap.exists()
    ? (gatewaySnap.val() as { status?: string }).status
    : 'UNKNOWN';

  // ADR-017: Offline fail-fast for cloud commands
  if (gatewayStatus !== 'ONLINE' || device.connection !== 'ONLINE') {
    await writeAuditLog(ctx.homeId, {
      actorUid: ctx.uid,
      actorRole: ctx.role,
      action: 'COMMAND_REJECTED_OFFLINE',
      targetType: 'device',
      targetId: deviceId,
      outcome: 'FAILED',
      requestId: clientRequestId,
      details: {
        gatewayStatus: String(gatewayStatus),
        deviceConnection: String(device.connection),
      },
    });
    throw new HttpsError(
      'failed-precondition',
      'Cannot issue command while target device or gateway is offline.',
      {
        errorCode: 'DEVICE_OFFLINE',
        messageKey: 'error.device_offline',
      }
    );
  }

  const settings = (homeSnap.val()?.settings ?? {}) as {
    commandTtlMs?: number;
    ackDeadlineMs?: number;
  };
  const ttlMs = typeof settings.commandTtlMs === 'number' ? settings.commandTtlMs : 15000;
  const ackDeadlineMs = Math.min(
    typeof settings.ackDeadlineMs === 'number' ? settings.ackDeadlineMs : 10000,
    ttlMs
  );

  const commandId = newUlid();
  const now = Date.now();
  let nextVersion = 1;

  // Atomic transaction to guarantee strictly monotonic desiredState.version
  const txResult = await db
    .ref(`homes/${ctx.homeId}/devices/${deviceId}`)
    .transaction((current) => {
      if (!current) return current;
      const prevVersion = Number(current.desiredState?.version ?? 0);
      nextVersion = prevVersion + 1;
      return {
        ...current,
        desiredState: {
          power,
          version: nextVersion,
          commandId,
          updatedAt: now,
          requestedBy: ctx.uid,
        },
        pendingCommandId: commandId,
        updatedAt: now,
      };
    });

  if (!txResult.committed) {
    throw new HttpsError('aborted', 'Concurrent device update failed. Please retry.', {
      errorCode: 'TX_ABORTED',
      messageKey: 'error.tx_aborted',
    });
  }

  const command: Record<string, unknown> = {
    commandId,
    deviceId,
    action: 'SET_POWER',
    params: { power },
    status: 'PENDING',
    source: 'USER',
    issuedBy: ctx.uid,
    desiredVersion: nextVersion,
    issuedAt: now,
    expiresAt: now + ttlMs,
    ackDeadline: now + ackDeadlineMs,
    updatedAt: now,
    schemaVersion: 1,
  };
  if (clientRequestId) command.clientRequestId = clientRequestId;

  await db.ref(`homes/${ctx.homeId}/commands/${commandId}`).set(command);
  await saveIdempotency(ctx.homeId, 'sendDeviceCommand', clientRequestId, payloadHash, command);
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'COMMAND_ISSUED',
    targetType: 'device',
    targetId: deviceId,
    outcome: 'SUCCESS',
    requestId: clientRequestId ?? commandId,
    details: { power, commandId, desiredVersion: nextVersion },
  });

  return { ok: true, data: command };
});

// ---------------------------------------------------------------------------
// OP-CMD-003: sweepExpiredCommands (deterministic timeout/expiry sweep for Emulator)
// ---------------------------------------------------------------------------
export const sweepExpiredCommands = onCall({ region: REGION }, async (request) => {
  const ctx = await requireAuthAndRole(request.auth, ['ADMIN', 'MEMBER'], 'SWEEP_COMMANDS');
  const db = getDb();
  const now = Date.now();
  const snap = await db.ref(`homes/${ctx.homeId}/commands`).get();
  const updated: string[] = [];

  if (snap.exists()) {
    const all = snap.val() as Record<
      string,
      {
        commandId: string;
        deviceId: string;
        status: string;
        issuedBy: string;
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

      if (nextStatus) {
        await db.ref(`homes/${ctx.homeId}/commands/${cmd.commandId}`).update({
          status: nextStatus,
          errorCode: nextStatus === 'EXPIRED' ? 'EXPIRED_AT_NODE' : 'DEVICE_OFFLINE',
          updatedAt: now,
        });

        const devRef = db.ref(`homes/${ctx.homeId}/devices/${cmd.deviceId}/pendingCommandId`);
        const pendingSnap = await devRef.get();
        if (pendingSnap.val() === cmd.commandId) {
          await devRef.remove();
        }

        await writeSystemEvent(ctx.homeId, {
          level: 'WARNING',
          source: 'FUNCTION',
          category: 'COMMAND',
          code: nextStatus === 'EXPIRED' ? 'COMMAND_EXPIRED' : 'COMMAND_TIMEOUT',
          messageKey: nextStatus === 'EXPIRED' ? 'event.command_expired' : 'event.command_timeout',
          params: { commandId: cmd.commandId, deviceId: cmd.deviceId },
        });

        if (cmd.issuedBy && !cmd.issuedBy.startsWith('automation:')) {
          await createNotification(ctx.homeId, cmd.issuedBy, {
            type: 'COMMAND_FAILED',
            severity: 'WARNING',
            titleKey: 'notif.command_failed.title',
            bodyKey: 'notif.command_failed.body',
            params: { deviceId: cmd.deviceId, status: nextStatus },
            refType: 'command',
            refId: cmd.commandId,
          });
        }
        updated.push(cmd.commandId);
      }
    }
  }

  return { ok: true, data: { sweptCount: updated.length, commandIds: updated } };
});

// ---------------------------------------------------------------------------
// OP-FACE-002: requestFaceEnrollment (Metadata only — SEC-006)
// ---------------------------------------------------------------------------
export const requestFaceEnrollment = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'requestFaceEnrollment');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['displayName', 'consentConfirmed', 'linkedUid', 'clientRequestId']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'FACE_ENROLL_REQUESTED');

  const displayName = typeof payload.displayName === 'string' ? payload.displayName.trim() : '';
  const consentConfirmed = payload.consentConfirmed === true;
  const linkedUid = typeof payload.linkedUid === 'string' ? payload.linkedUid.trim() : undefined;
  const clientRequestId =
    typeof payload.clientRequestId === 'string' ? payload.clientRequestId : undefined;

  if (!displayName || displayName.length > 60) {
    throw new HttpsError('invalid-argument', 'displayName must be 1–60 characters.', {
      errorCode: 'INVALID_DISPLAY_NAME',
      messageKey: 'error.invalid_display_name',
    });
  }
  if (!consentConfirmed) {
    throw new HttpsError(
      'failed-precondition',
      'Explicit biometric consent confirmation is required.',
      {
        errorCode: 'CONSENT_REQUIRED',
        messageKey: 'error.consent_required',
      }
    );
  }

  const db = getDb();
  const faceServiceSnap = await db.ref(`homes/${ctx.homeId}/system/faceService`).get();
  const fsState = faceServiceSnap.exists()
    ? (faceServiceSnap.val() as { state?: string }).state
    : 'UNKNOWN';

  if (fsState !== 'RUNNING') {
    throw new HttpsError('failed-precondition', 'Local FaceService is currently unavailable.', {
      errorCode: 'FACESERVICE_UNAVAILABLE',
      messageKey: 'error.faceservice_unavailable',
    });
  }

  const now = Date.now();
  const faceUserId = `fu_${newUlid()}`;
  const requestId = newUlid();

  const faceUser: Record<string, unknown> = {
    faceUserId,
    displayName,
    status: 'PENDING_ENROLLMENT',
    consentRecordedAt: now,
    consentRecordedBy: ctx.uid,
    pendingRequestId: requestId,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1,
  };
  if (linkedUid) faceUser.linkedUid = linkedUid;

  const faceRequest = {
    requestId,
    type: 'ENROLL',
    faceUserId,
    status: 'QUEUED',
    requestedBy: ctx.uid,
    createdAt: now,
    expiresAt: now + 300000,
    schemaVersion: 1,
  };

  await db.ref(`homes/${ctx.homeId}/faceUsers/${faceUserId}`).set(faceUser);
  await db.ref(`homes/${ctx.homeId}/faceRequests/${requestId}`).set(faceRequest);
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'FACE_ENROLL_REQUESTED',
    targetType: 'faceUser',
    targetId: faceUserId,
    outcome: 'SUCCESS',
    requestId: clientRequestId ?? requestId,
  });

  return { ok: true, data: faceRequest };
});

// ---------------------------------------------------------------------------
// OP-FACE-003: requestFaceActivation
// ---------------------------------------------------------------------------
export const requestFaceActivation = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'requestFaceActivation');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['faceUserId', 'active', 'clientRequestId']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'FACE_ACTIVATION_REQUESTED');

  const faceUserId = typeof payload.faceUserId === 'string' ? payload.faceUserId : '';
  const active = typeof payload.active === 'boolean' ? payload.active : null;
  if (!faceUserId || active === null) {
    throw new HttpsError('invalid-argument', 'faceUserId and boolean active are required.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  const db = getDb();
  const userSnap = await db.ref(`homes/${ctx.homeId}/faceUsers/${faceUserId}`).get();
  if (!userSnap.exists()) {
    throw new HttpsError('not-found', 'Face user not found.', {
      errorCode: 'FACE_USER_NOT_FOUND',
      messageKey: 'error.face_user_not_found',
    });
  }

  const now = Date.now();
  const requestId = newUlid();
  const faceRequest = {
    requestId,
    type: 'SET_ACTIVE',
    faceUserId,
    active,
    status: 'QUEUED',
    requestedBy: ctx.uid,
    createdAt: now,
    expiresAt: now + 300000,
    schemaVersion: 1,
  };

  await db.ref(`homes/${ctx.homeId}/faceRequests/${requestId}`).set(faceRequest);
  await db.ref(`homes/${ctx.homeId}/faceUsers/${faceUserId}`).update({
    pendingRequestId: requestId,
    updatedAt: now,
  });
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'FACE_ACTIVATION_REQUESTED',
    targetType: 'faceUser',
    targetId: faceUserId,
    outcome: 'SUCCESS',
    requestId,
    details: { active },
  });

  return { ok: true, data: faceRequest };
});

// ---------------------------------------------------------------------------
// OP-FACE-004: requestFaceDeletion (Requires Raspberry Pi / Gateway confirmation)
// ---------------------------------------------------------------------------
export const requestFaceDeletion = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'requestFaceDeletion');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['faceUserId', 'confirmName', 'clientRequestId']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'FACE_DELETE_REQUESTED');

  const faceUserId = typeof payload.faceUserId === 'string' ? payload.faceUserId : '';
  const confirmName = typeof payload.confirmName === 'string' ? payload.confirmName.trim() : '';
  if (!faceUserId || !confirmName) {
    throw new HttpsError('invalid-argument', 'faceUserId and confirmName are required.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  const db = getDb();
  const userSnap = await db.ref(`homes/${ctx.homeId}/faceUsers/${faceUserId}`).get();
  if (!userSnap.exists()) {
    throw new HttpsError('not-found', 'Face user not found.', {
      errorCode: 'FACE_USER_NOT_FOUND',
      messageKey: 'error.face_user_not_found',
    });
  }
  const existing = userSnap.val() as { displayName: string };
  if (existing.displayName !== confirmName) {
    throw new HttpsError('invalid-argument', 'Confirmation name does not match face user.', {
      errorCode: 'CONFIRM_NAME_MISMATCH',
      messageKey: 'error.confirm_name_mismatch',
    });
  }

  const now = Date.now();
  const requestId = newUlid();
  const faceRequest = {
    requestId,
    type: 'DELETE',
    faceUserId,
    status: 'QUEUED',
    requestedBy: ctx.uid,
    createdAt: now,
    expiresAt: now + 300000,
    schemaVersion: 1,
  };

  await db.ref(`homes/${ctx.homeId}/faceRequests/${requestId}`).set(faceRequest);
  await db.ref(`homes/${ctx.homeId}/faceUsers/${faceUserId}`).update({
    status: 'PENDING_DELETION',
    pendingRequestId: requestId,
    updatedAt: now,
  });
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'FACE_DELETE_REQUESTED',
    targetType: 'faceUser',
    targetId: faceUserId,
    outcome: 'SUCCESS',
    requestId,
  });

  return { ok: true, data: faceRequest };
});

// ---------------------------------------------------------------------------
// OP-FACE-005: cancelFaceRequest
// ---------------------------------------------------------------------------
export const cancelFaceRequest = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'cancelFaceRequest');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['requestId']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'FACE_REQUEST_CANCELLED');
  const requestId = typeof payload.requestId === 'string' ? payload.requestId : '';
  if (!requestId) {
    throw new HttpsError('invalid-argument', 'requestId is required.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  const db = getDb();
  const reqRef = db.ref(`homes/${ctx.homeId}/faceRequests/${requestId}`);
  const snap = await reqRef.get();
  if (!snap.exists()) {
    throw new HttpsError('not-found', 'Face request not found.', {
      errorCode: 'NOT_FOUND',
      messageKey: 'error.not_found',
    });
  }
  const req = snap.val() as { status: string; faceUserId: string };
  if (!['QUEUED', 'AWAITING_SUBJECT', 'IN_PROGRESS'].includes(req.status)) {
    throw new HttpsError('failed-precondition', 'Face request is already terminal.', {
      errorCode: 'ALREADY_TERMINAL',
      messageKey: 'error.already_terminal',
    });
  }

  const now = Date.now();
  await reqRef.update({ status: 'CANCELLED', failureReason: 'CANCELLED', completedAt: now });
  await db.ref(`homes/${ctx.homeId}/faceUsers/${req.faceUserId}/pendingRequestId`).remove();
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'FACE_REQUEST_CANCELLED',
    targetType: 'faceRequest',
    targetId: requestId,
    outcome: 'SUCCESS',
  });

  return { ok: true, data: { requestId, status: 'CANCELLED' } };
});

// ---------------------------------------------------------------------------
// OP-AUTO-002 / OP-AUTO-003: upsertAutomation
// ---------------------------------------------------------------------------
export const upsertAutomation = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'upsertAutomation');
  assertNoBiometricKeys(payload);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'AUTOMATION_UPSERTED');

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const enabled = typeof payload.enabled === 'boolean' ? payload.enabled : false;
  const trigger = assertPlainObject(payload.trigger, 'trigger');
  const action = assertPlainObject(payload.action, 'action');
  const priority = Number(payload.priority ?? 50);
  const cooldownSeconds = Number(payload.cooldownSeconds ?? 300);
  const manualOverrideSeconds = Number(payload.manualOverrideSeconds ?? 600);
  const offlinePolicy = payload.offlinePolicy === 'CLOUD_ONLY' ? 'CLOUD_ONLY' : 'GATEWAY';

  if (!name || name.length > 60 || priority < 1 || priority > 100 || cooldownSeconds < 60) {
    throw new HttpsError('invalid-argument', 'Invalid automation rule parameters.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  // Hard security rule: forbid door unlock automation actions
  if (action.type === 'DEVICE_COMMAND') {
    const targetDevice = String(action.deviceId ?? '');
    if (
      !targetDevice ||
      targetDevice === 'door-01' ||
      targetDevice.toLowerCase().includes('door') ||
      (action.power !== 'ON' && action.power !== 'OFF')
    ) {
      await writeAuditLog(ctx.homeId, {
        actorUid: ctx.uid,
        actorRole: ctx.role,
        action: 'AUTOMATION_DOOR_ACTION_BLOCKED',
        targetType: 'automation',
        targetId: targetDevice || 'unknown',
        outcome: 'DENIED',
      });
      throw new HttpsError(
        'failed-precondition',
        'Door unlock actions are prohibited in automations.',
        {
          errorCode: 'REMOTE_DOOR_UNLOCK_PROHIBITED',
          messageKey: 'error.remote_door_prohibited',
        }
      );
    }
  } else if (action.type !== 'NOTIFY') {
    throw new HttpsError('invalid-argument', 'Unsupported automation action type.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  const ruleId =
    typeof payload.ruleId === 'string' && payload.ruleId.trim().length > 0
      ? payload.ruleId.trim()
      : newUlid();
  const now = Date.now();
  const rule = {
    ruleId,
    name,
    enabled,
    trigger,
    action,
    priority,
    cooldownSeconds,
    manualOverrideSeconds,
    offlinePolicy,
    createdBy: ctx.uid,
    updatedAt: now,
    schemaVersion: 1,
  };

  await getDb().ref(`homes/${ctx.homeId}/automation/${ruleId}`).set(rule);
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'AUTOMATION_UPSERTED',
    targetType: 'automation',
    targetId: ruleId,
    outcome: 'SUCCESS',
  });

  return { ok: true, data: rule };
});

// ---------------------------------------------------------------------------
// OP-AUTO-004: deleteAutomation
// ---------------------------------------------------------------------------
export const deleteAutomation = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'deleteAutomation');
  assertAllowedKeys(payload, ['ruleId']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'AUTOMATION_DELETED');
  const ruleId = typeof payload.ruleId === 'string' ? payload.ruleId.trim() : '';
  if (!ruleId) {
    throw new HttpsError('invalid-argument', 'ruleId is required.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  await getDb().ref(`homes/${ctx.homeId}/automation/${ruleId}`).remove();
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'AUTOMATION_DELETED',
    targetType: 'automation',
    targetId: ruleId,
    outcome: 'SUCCESS',
  });

  return { ok: true, data: { ruleId } };
});

// ---------------------------------------------------------------------------
// OP-USER-001: listHomeMembers (ADMIN only)
// ---------------------------------------------------------------------------
export const listHomeMembers = onCall({ region: REGION }, async (request) => {
  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'LIST_MEMBERS');
  const db = getDb();
  const membersSnap = await db.ref(`homes/${ctx.homeId}/members`).get();
  if (!membersSnap.exists()) return { ok: true, data: [] };

  const membersMap = membersSnap.val() as Record<string, MemberDoc>;
  const results = await Promise.all(
    Object.values(membersMap).map(async (member) => {
      const userSnap = await db.ref(`users/${member.uid}`).get();
      const user = userSnap.exists() ? (userSnap.val() as UserDoc) : null;
      return {
        member,
        displayName: user?.displayName ?? member.uid,
        email: user?.email ?? `${member.uid}@smarthome.test`,
      };
    })
  );

  return { ok: true, data: results };
});

// ---------------------------------------------------------------------------
// OP-USER-002 / OP-USER-003: upsertMember (Last-ADMIN transactional protection)
// ---------------------------------------------------------------------------
export const upsertMember = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'upsertMember');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['uid', 'displayName', 'email', 'role']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'MEMBER_UPSERTED');

  const displayName = typeof payload.displayName === 'string' ? payload.displayName.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const role = payload.role as UserRole;
  const targetUidInput =
    typeof payload.uid === 'string' && payload.uid.trim() ? payload.uid.trim() : undefined;

  if (!displayName || !email || !['ADMIN', 'MEMBER', 'VIEWER'].includes(role)) {
    throw new HttpsError('invalid-argument', 'Invalid member parameters.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  const db = getDb();
  const authAdmin = getAuthAdmin();
  const now = Date.now();
  let targetUid = targetUidInput;

  if (!targetUid) {
    // Provision new Auth user in Emulator
    try {
      const existingAuth = await authAdmin.getUserByEmail(email);
      targetUid = existingAuth.uid;
    } catch {
      const created = await authAdmin.createUser({
        email,
        displayName,
        password: 'TempPassword123!',
      });
      targetUid = created.uid;
    }
  }

  let abortedLastAdmin = false;
  const tx = await db.ref(`homes/${ctx.homeId}/members`).transaction((current) => {
    if (current === null) return current;
    const map: Record<string, MemberDoc> = { ...current };
    const existing = map[targetUid!];

    if (existing && existing.role === 'ADMIN' && existing.status === 'ACTIVE' && role !== 'ADMIN') {
      const activeAdmins = Object.values(map).filter(
        (m) => m.role === 'ADMIN' && m.status === 'ACTIVE'
      );
      if (activeAdmins.length <= 1) {
        abortedLastAdmin = true;
        return; // abort transaction
      }
    }

    map[targetUid!] = {
      uid: targetUid!,
      role,
      status: existing?.status ?? 'ACTIVE',
      invitedBy: existing?.invitedBy ?? ctx.uid,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      ...(existing?.lastLoginAt ? { lastLoginAt: existing.lastLoginAt } : {}),
      schemaVersion: 1,
    };
    return map;
  });

  if (abortedLastAdmin || !tx.committed) {
    throw new HttpsError(
      'failed-precondition',
      'Cannot demote the last active ADMIN of this home.',
      {
        errorCode: 'LAST_ADMIN_PROTECTED',
        messageKey: 'error.last_admin_protected',
      }
    );
  }

  const userRef = db.ref(`users/${targetUid}`);
  const userSnap = await userRef.get();
  if (userSnap.exists()) {
    await userRef.update({ displayName, email });
  } else {
    await userRef.set({
      uid: targetUid,
      displayName,
      email,
      locale: 'vi',
      theme: 'system',
      homeId: ctx.homeId,
      createdAt: now,
      schemaVersion: 1,
    });
  }

  await authAdmin.setCustomUserClaims(targetUid, { homeId: ctx.homeId, role });
  await authAdmin.revokeRefreshTokens(targetUid);

  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: targetUidInput ? 'MEMBER_ROLE_UPDATED' : 'MEMBER_INVITED',
    targetType: 'member',
    targetId: targetUid,
    outcome: 'SUCCESS',
    details: { role },
  });

  return { ok: true, data: { uid: targetUid, role } };
});

// ---------------------------------------------------------------------------
// OP-USER-004: toggleMemberStatus (Last-ADMIN protection + token revocation)
// ---------------------------------------------------------------------------
export const toggleMemberStatus = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'toggleMemberStatus');
  assertAllowedKeys(payload, ['uid']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'MEMBER_STATUS_TOGGLED');
  const targetUid = typeof payload.uid === 'string' ? payload.uid.trim() : '';
  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'uid is required.', {
      errorCode: 'INVALID_PARAMS',
      messageKey: 'error.invalid_params',
    });
  }

  const db = getDb();
  const preCheck = await db.ref(`homes/${ctx.homeId}/members/${targetUid}`).get();
  if (!preCheck.exists()) {
    throw new HttpsError('not-found', 'Member not found.', {
      errorCode: 'MEMBER_NOT_FOUND',
      messageKey: 'error.member_not_found',
    });
  }

  let abortedLastAdmin = false;
  let notFound = false;
  let nextStatus: 'ACTIVE' | 'DISABLED' = 'DISABLED';

  const tx = await db.ref(`homes/${ctx.homeId}/members`).transaction((current) => {
    if (current === null) return current;
    if (!current[targetUid]) {
      notFound = true;
      return;
    }
    const map: Record<string, MemberDoc> = { ...current };
    const existing = map[targetUid];
    nextStatus = existing.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';

    if (existing.role === 'ADMIN' && existing.status === 'ACTIVE' && nextStatus === 'DISABLED') {
      const activeAdmins = Object.values(map).filter(
        (m) => m.role === 'ADMIN' && m.status === 'ACTIVE'
      );
      if (activeAdmins.length <= 1) {
        abortedLastAdmin = true;
        return;
      }
    }

    map[targetUid] = {
      ...existing,
      status: nextStatus,
      updatedAt: Date.now(),
    };
    return map;
  });

  if (notFound) {
    throw new HttpsError('not-found', 'Member not found.', {
      errorCode: 'MEMBER_NOT_FOUND',
      messageKey: 'error.member_not_found',
    });
  }
  if (abortedLastAdmin || !tx.committed) {
    throw new HttpsError(
      'failed-precondition',
      'Cannot disable the last active ADMIN of this home.',
      {
        errorCode: 'LAST_ADMIN_PROTECTED',
        messageKey: 'error.last_admin_protected',
      }
    );
  }

  const authAdmin = getAuthAdmin();
  try {
    await authAdmin.updateUser(targetUid, { disabled: nextStatus === 'DISABLED' });
    if (nextStatus === 'DISABLED') {
      await authAdmin.revokeRefreshTokens(targetUid);
    }
  } catch {
    // User might not exist in Auth Emulator if seeded only in RTDB
  }

  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: nextStatus === 'DISABLED' ? 'MEMBER_DISABLED' : 'MEMBER_REACTIVATED',
    targetType: 'member',
    targetId: targetUid,
    outcome: 'SUCCESS',
    details: { status: nextStatus },
  });

  return { ok: true, data: { uid: targetUid, status: nextStatus } };
});

// ---------------------------------------------------------------------------
// OP-SET-001: updateHomeSettings (ADMIN only)
// ---------------------------------------------------------------------------
export const updateHomeSettings = onCall({ region: REGION }, async (request) => {
  const payload = assertPlainObject(request.data, 'updateHomeSettings');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, [
    'name',
    'timezone',
    'staleSeconds',
    'commandTtlMs',
    'ackDeadlineMs',
    'telemetryIntervalS',
  ]);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'HOME_SETTINGS_UPDATED');
  const db = getDb();
  const profileRef = db.ref(`homes/${ctx.homeId}/profile`);
  const snap = await profileRef.get();
  if (!snap.exists()) {
    throw new HttpsError('not-found', 'Home profile not found.');
  }

  const current = snap.val() as {
    name: string;
    timezone: string;
    settings: {
      staleSeconds: number;
      commandTtlMs: number;
      ackDeadlineMs: number;
      telemetryIntervalS: number;
    };
  };

  const staleSeconds =
    payload.staleSeconds !== undefined
      ? Number(payload.staleSeconds)
      : current.settings.staleSeconds;
  const commandTtlMs =
    payload.commandTtlMs !== undefined
      ? Number(payload.commandTtlMs)
      : current.settings.commandTtlMs;
  const ackDeadlineMs =
    payload.ackDeadlineMs !== undefined
      ? Number(payload.ackDeadlineMs)
      : current.settings.ackDeadlineMs;
  const telemetryIntervalS =
    payload.telemetryIntervalS !== undefined
      ? Number(payload.telemetryIntervalS)
      : current.settings.telemetryIntervalS;

  if (
    staleSeconds < 10 ||
    staleSeconds > 600 ||
    commandTtlMs < 3000 ||
    commandTtlMs > 60000 ||
    ackDeadlineMs < 3000 ||
    ackDeadlineMs > commandTtlMs ||
    telemetryIntervalS < 2 ||
    telemetryIntervalS > 300
  ) {
    throw new HttpsError('invalid-argument', 'Home settings out of valid range.', {
      errorCode: 'INVALID_SETTINGS',
      messageKey: 'error.invalid_settings',
    });
  }

  const nextProfile = {
    ...current,
    name:
      typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : current.name,
    timezone:
      typeof payload.timezone === 'string' && payload.timezone.trim()
        ? payload.timezone.trim()
        : current.timezone,
    settings: {
      staleSeconds,
      commandTtlMs,
      ackDeadlineMs,
      telemetryIntervalS,
    },
  };

  await profileRef.set(nextProfile);
  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'HOME_SETTINGS_UPDATED',
    targetType: 'home',
    targetId: ctx.homeId,
    outcome: 'SUCCESS',
  });

  return { ok: true, data: nextProfile };
});

// ---------------------------------------------------------------------------
// Phase 4 (ADR-010 / SEC-009): Least-Privilege Gateway Provisioning & Refresh
// OP-GW-003: createGatewayProvisioningCode (ADMIN callable)
// OP-GW-001: exchangeGatewayProvisioningCode (HTTPS POST)
// OP-GW-002: refreshGatewayToken (HTTPS POST)
// revokeGatewayCredential (ADMIN callable)
// ---------------------------------------------------------------------------

const GATEWAY_ID_RE = /^[a-z0-9-]{3,40}$/;
const HOME_ID_RE = /^[a-z0-9-]{3,40}$/;
const PROVISIONING_CODE_TTL_MS = 15 * 60 * 1000;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function timingSafeHexEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function assertEmulatorRuntime(): void {
  const projectId = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || '';
  const dbHost = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '';
  const isLoopback = (host: string) =>
    /^(?:127\.0\.0\.1|localhost):[1-9]\d{0,4}$/.test(host);
  if (
    process.env.FUNCTIONS_EMULATOR !== 'true' ||
    projectId !== 'demo-smart-home-iot' ||
    !isLoopback(authHost) ||
    !isLoopback(dbHost)
  ) {
    throw new HttpsError(
      'failed-precondition',
      'Gateway provisioning endpoint is restricted to local emulator runtime in Phase 4.',
      { errorCode: 'EMULATOR_ONLY', messageKey: 'error.emulator_only' }
    );
  }
}

export const createGatewayProvisioningCode = onCall({ region: REGION }, async (request) => {
  assertEmulatorRuntime();
  const payload = assertPlainObject(request.data, 'createGatewayProvisioningCode');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['gatewayId']);

  const ctx = await requireAuthAndRole(
    request.auth,
    ['ADMIN'],
    'GATEWAY_PROVISIONING_CODE_CREATED'
  );

  const gatewayId = typeof payload.gatewayId === 'string' ? payload.gatewayId.trim() : '';
  if (!GATEWAY_ID_RE.test(gatewayId)) {
    throw new HttpsError('invalid-argument', 'gatewayId must match ^[a-z0-9-]{3,40}$.', {
      errorCode: 'INVALID_ARGUMENT',
      messageKey: 'error.invalid_argument',
    });
  }

  const now = Date.now();
  const expiresAt = now + PROVISIONING_CODE_TTL_MS;
  const rawCode = crypto.randomBytes(24).toString('base64url');
  const codeHash = sha256Hex(rawCode);

  await getDb().ref(`homes/${ctx.homeId}/gatewayProvisioningCodes/${codeHash}`).set({
    codeHash,
    homeId: ctx.homeId,
    gatewayId,
    createdBy: ctx.uid,
    createdAt: now,
    expiresAt,
    used: false,
    schemaVersion: 1,
  });

  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'GATEWAY_PROVISIONING_CODE_CREATED',
    targetType: 'gateway',
    targetId: gatewayId,
    outcome: 'SUCCESS',
    details: { expiresAt },
  });

  return {
    ok: true,
    data: {
      homeId: ctx.homeId,
      gatewayId,
      provisioningCode: rawCode,
      expiresAt,
    },
  };
});

export const exchangeGatewayProvisioningCode = onRequest({ region: REGION }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, errorCode: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    assertEmulatorRuntime();
    const body = assertPlainObject(req.body, 'exchangeGatewayProvisioningCode');
    assertNoBiometricKeys(body);
    assertAllowedKeys(body, ['homeId', 'gatewayId', 'provisioningCode']);

    const homeId = typeof body.homeId === 'string' ? body.homeId.trim() : '';
    const gatewayId = typeof body.gatewayId === 'string' ? body.gatewayId.trim() : '';
    const provisioningCode =
      typeof body.provisioningCode === 'string' ? body.provisioningCode.trim() : '';

    if (!HOME_ID_RE.test(homeId) || !GATEWAY_ID_RE.test(gatewayId) || provisioningCode.length < 16) {
      res.status(400).json({ ok: false, errorCode: 'INVALID_ARGUMENT' });
      return;
    }

    const db = getDb();
    const codeHash = sha256Hex(provisioningCode);
    const codeRef = db.ref(`homes/${homeId}/gatewayProvisioningCodes/${codeHash}`);
    const now = Date.now();

    let rejectReason: string | null = null;
    const tx = await codeRef.transaction((current) => {
      if (current === null) return current;
      if (current.used === true) {
        rejectReason = 'CODE_ALREADY_USED';
        return;
      }
      if (typeof current.expiresAt !== 'number' || now > current.expiresAt) {
        rejectReason = 'CODE_EXPIRED';
        return;
      }
      if (current.gatewayId !== gatewayId || current.homeId !== homeId) {
        rejectReason = 'GATEWAY_MISMATCH';
        return;
      }
      return { ...current, used: true, usedAt: now };
    });

    if (!tx.committed || !tx.snapshot.exists() || rejectReason) {
      res.status(403).json({
        ok: false,
        errorCode: rejectReason || 'INVALID_PROVISIONING_CODE',
      });
      return;
    }

    const refreshSecret = crypto.randomBytes(32).toString('base64url');
    const refreshSecretHash = sha256Hex(refreshSecret);

    const regRef = db.ref(`homes/${homeId}/gatewayRegistry/${gatewayId}`);
    let tokenVersion = 1;
    const regTx = await regRef.transaction((current) => {
      const prevVersion = Number(current?.tokenVersion ?? 0);
      tokenVersion = prevVersion + 1;
      return {
        gatewayId,
        homeId,
        status: 'ACTIVE',
        tokenVersion,
        refreshSecretHash,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
        schemaVersion: 1,
      };
    });

    if (!regTx.committed) {
      res.status(409).json({ ok: false, errorCode: 'TX_ABORTED' });
      return;
    }

    const authAdmin = getAuthAdmin();
    try {
      await authAdmin.updateUser(gatewayId, { disabled: false });
    } catch {
      await authAdmin.createUser({
        uid: gatewayId,
        displayName: `Gateway ${gatewayId}`,
        disabled: false,
      });
    }

    const customToken = await authAdmin.createCustomToken(gatewayId, {
      isGateway: true,
      homeId,
      gatewayId,
      tokenVersion,
    });

    await writeAuditLog(homeId, {
      actorUid: `gateway:${gatewayId}`,
      actorRole: 'GATEWAY',
      action: 'GATEWAY_CREDENTIALS_ISSUED',
      targetType: 'gateway',
      targetId: gatewayId,
      outcome: 'SUCCESS',
      details: { tokenVersion },
    });

    res.status(200).json({
      ok: true,
      data: {
        homeId,
        gatewayId,
        customToken,
        refreshSecret,
        tokenVersion,
        expiresInSec: 3600,
      },
    });
  } catch (err) {
    if (err instanceof HttpsError) {
      res.status(400).json({ ok: false, errorCode: 'INVALID_ARGUMENT' });
      return;
    }
    res.status(500).json({ ok: false, errorCode: 'INTERNAL' });
  }
});

export const refreshGatewayToken = onRequest({ region: REGION }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, errorCode: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    assertEmulatorRuntime();
    const body = assertPlainObject(req.body, 'refreshGatewayToken');
    assertNoBiometricKeys(body);
    assertAllowedKeys(body, ['homeId', 'gatewayId', 'refreshSecret']);

    const homeId = typeof body.homeId === 'string' ? body.homeId.trim() : '';
    const gatewayId = typeof body.gatewayId === 'string' ? body.gatewayId.trim() : '';
    const refreshSecret = typeof body.refreshSecret === 'string' ? body.refreshSecret.trim() : '';

    if (!HOME_ID_RE.test(homeId) || !GATEWAY_ID_RE.test(gatewayId) || refreshSecret.length < 16) {
      res.status(400).json({ ok: false, errorCode: 'INVALID_ARGUMENT' });
      return;
    }

    const db = getDb();
    const regRef = db.ref(`homes/${homeId}/gatewayRegistry/${gatewayId}`);
    const snap = await regRef.get();
    if (!snap.exists()) {
      res.status(403).json({ ok: false, errorCode: 'GATEWAY_NOT_REGISTERED' });
      return;
    }

    const current = snap.val() as {
      status?: string;
      refreshSecretHash?: string;
      tokenVersion?: number;
    };
    const providedHash = sha256Hex(refreshSecret);
    if (
      current.status !== 'ACTIVE' ||
      !current.refreshSecretHash ||
      !timingSafeHexEquals(providedHash, current.refreshSecretHash)
    ) {
      await writeAuditLog(homeId, {
        actorUid: `gateway:${gatewayId}`,
        actorRole: 'GATEWAY',
        action: 'GATEWAY_CREDENTIALS_REFRESHED',
        targetType: 'gateway',
        targetId: gatewayId,
        outcome: 'DENIED',
      });
      res.status(403).json({ ok: false, errorCode: 'GATEWAY_CREDENTIAL_REVOKED_OR_INVALID' });
      return;
    }

    const now = Date.now();
    const nextRefreshSecret = crypto.randomBytes(32).toString('base64url');
    const nextRefreshSecretHash = sha256Hex(nextRefreshSecret);
    const nextTokenVersion = Number(current.tokenVersion ?? 0) + 1;

    await regRef.update({
      tokenVersion: nextTokenVersion,
      refreshSecretHash: nextRefreshSecretHash,
      updatedAt: now,
    });

    const customToken = await getAuthAdmin().createCustomToken(gatewayId, {
      isGateway: true,
      homeId,
      gatewayId,
      tokenVersion: nextTokenVersion,
    });

    await writeAuditLog(homeId, {
      actorUid: `gateway:${gatewayId}`,
      actorRole: 'GATEWAY',
      action: 'GATEWAY_CREDENTIALS_REFRESHED',
      targetType: 'gateway',
      targetId: gatewayId,
      outcome: 'SUCCESS',
      details: { tokenVersion: nextTokenVersion },
    });

    res.status(200).json({
      ok: true,
      data: {
        homeId,
        gatewayId,
        customToken,
        refreshSecret: nextRefreshSecret,
        tokenVersion: nextTokenVersion,
        expiresInSec: 3600,
      },
    });
  } catch (err) {
    if (err instanceof HttpsError) {
      res.status(400).json({ ok: false, errorCode: 'INVALID_ARGUMENT' });
      return;
    }
    res.status(500).json({ ok: false, errorCode: 'INTERNAL' });
  }
});

export const revokeGatewayCredential = onCall({ region: REGION }, async (request) => {
  assertEmulatorRuntime();
  const payload = assertPlainObject(request.data, 'revokeGatewayCredential');
  assertNoBiometricKeys(payload);
  assertAllowedKeys(payload, ['gatewayId']);

  const ctx = await requireAuthAndRole(request.auth, ['ADMIN'], 'GATEWAY_CREDENTIALS_REVOKED');
  const gatewayId = typeof payload.gatewayId === 'string' ? payload.gatewayId.trim() : '';
  if (!GATEWAY_ID_RE.test(gatewayId)) {
    throw new HttpsError('invalid-argument', 'gatewayId must match ^[a-z0-9-]{3,40}$.', {
      errorCode: 'INVALID_ARGUMENT',
      messageKey: 'error.invalid_argument',
    });
  }

  const db = getDb();
  const regRef = db.ref(`homes/${ctx.homeId}/gatewayRegistry/${gatewayId}`);
  const snap = await regRef.get();
  if (!snap.exists()) {
    throw new HttpsError('not-found', 'Gateway registration not found.', {
      errorCode: 'NOT_FOUND',
      messageKey: 'error.not_found',
    });
  }

  const now = Date.now();
  const prevVersion = Number((snap.val() as { tokenVersion?: number }).tokenVersion ?? 0);
  await regRef.update({
    status: 'REVOKED',
    tokenVersion: prevVersion + 1,
    refreshSecretHash: null,
    revokedAt: now,
    revokedBy: ctx.uid,
    updatedAt: now,
  });

  const authAdmin = getAuthAdmin();
  try {
    await authAdmin.updateUser(gatewayId, { disabled: true });
    await authAdmin.revokeRefreshTokens(gatewayId);
  } catch {
    // Ignore if user record absent in Auth Emulator
  }

  await writeAuditLog(ctx.homeId, {
    actorUid: ctx.uid,
    actorRole: ctx.role,
    action: 'GATEWAY_CREDENTIALS_REVOKED',
    targetType: 'gateway',
    targetId: gatewayId,
    outcome: 'SUCCESS',
  });

  return { ok: true, data: { gatewayId, status: 'REVOKED', revokedAt: now } };
});
