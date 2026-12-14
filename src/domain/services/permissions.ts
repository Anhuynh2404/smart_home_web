import type { UserRole } from '@/domain/entities';

export type AppCapability =
  | 'VIEW_OVERVIEW'
  | 'VIEW_DEVICES'
  | 'CONTROL_DEVICES'
  | 'VIEW_ENVIRONMENT'
  | 'VIEW_SECURITY'
  | 'VIEW_FACES'
  | 'MANAGE_FACES'
  | 'VIEW_ACCESS_HISTORY'
  | 'VIEW_ACCESS_SCORES'
  | 'EXPORT_ACCESS_HISTORY'
  | 'VIEW_USERS'
  | 'MANAGE_USERS'
  | 'VIEW_AUTOMATION'
  | 'MANAGE_AUTOMATION'
  | 'VIEW_NOTIFICATIONS'
  | 'VIEW_DIAGNOSTICS'
  | 'VIEW_DIAGNOSTICS_FULL'
  | 'VIEW_SYSTEM_LOGS'
  | 'VIEW_AUDIT_LOGS'
  | 'MANAGE_HOME_SETTINGS';

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<AppCapability>> = {
  ADMIN: new Set([
    'VIEW_OVERVIEW',
    'VIEW_DEVICES',
    'CONTROL_DEVICES',
    'VIEW_ENVIRONMENT',
    'VIEW_SECURITY',
    'VIEW_FACES',
    'MANAGE_FACES',
    'VIEW_ACCESS_HISTORY',
    'VIEW_ACCESS_SCORES',
    'EXPORT_ACCESS_HISTORY',
    'VIEW_USERS',
    'MANAGE_USERS',
    'VIEW_AUTOMATION',
    'MANAGE_AUTOMATION',
    'VIEW_NOTIFICATIONS',
    'VIEW_DIAGNOSTICS',
    'VIEW_DIAGNOSTICS_FULL',
    'VIEW_SYSTEM_LOGS',
    'VIEW_AUDIT_LOGS',
    'MANAGE_HOME_SETTINGS',
  ]),
  MEMBER: new Set([
    'VIEW_OVERVIEW',
    'VIEW_DEVICES',
    'CONTROL_DEVICES',
    'VIEW_ENVIRONMENT',
    'VIEW_SECURITY',
    'VIEW_FACES',
    'VIEW_ACCESS_HISTORY',
    'VIEW_AUTOMATION',
    'VIEW_NOTIFICATIONS',
    'VIEW_DIAGNOSTICS',
  ]),
  VIEWER: new Set([
    'VIEW_OVERVIEW',
    'VIEW_DEVICES',
    'VIEW_ENVIRONMENT',
    'VIEW_NOTIFICATIONS',
  ]),
};

/**
 * UI-only permission helper mirroring SECURITY_SPEC.md §4.
 * SECURITY WARNING: This is cosmetic only and NEVER replaces Phase 3 backend authorization.
 */
export function hasCapability(role: UserRole, capability: AppCapability): boolean {
  return ROLE_PERMISSIONS[role].has(capability);
}

export function canAccessRoute(role: UserRole, routePath: string): boolean {
  switch (routePath) {
    case '/':
    case '/devices':
    case '/environment':
    case '/notifications':
    case '/settings':
      return true;
    case '/security':
      return hasCapability(role, 'VIEW_SECURITY');
    case '/faces':
      return hasCapability(role, 'VIEW_FACES');
    case '/access':
      return hasCapability(role, 'VIEW_ACCESS_HISTORY');
    case '/users':
      return hasCapability(role, 'VIEW_USERS');
    case '/automation':
      return hasCapability(role, 'VIEW_AUTOMATION');
    case '/diagnostics':
      return hasCapability(role, 'VIEW_DIAGNOSTICS');
    case '/logs':
      return hasCapability(role, 'VIEW_SYSTEM_LOGS');
    default:
      if (routePath.startsWith('/devices/')) return hasCapability(role, 'VIEW_DEVICES');
      return true;
  }
}
