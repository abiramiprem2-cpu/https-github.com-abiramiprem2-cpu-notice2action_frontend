import type { User, UserWorkspaceRole } from '@/types';

/**
 * Resolves the effective workspace role from the user's backend profile role string.
 */
export function resolveWorkspaceRole(user: User | null): UserWorkspaceRole {
  if (!user) return 'user';
  const roleStr = (user.role || '').toLowerCase();
  if (roleStr.includes('admin') || roleStr.includes('coordinator') || roleStr.includes('hod')) {
    return 'admin';
  }
  return 'user';
}

export function isAdminUser(user: User | null): boolean {
  return resolveWorkspaceRole(user) === 'admin';
}
