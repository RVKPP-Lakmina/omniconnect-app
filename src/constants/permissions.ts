import type { Role } from '@/types';

/** One row of the "what each role can do" matrix shown on the Team page. */
export interface PermissionRow {
  capability: string;
  roles: Record<Role, boolean>;
}

export const PERMISSION_MATRIX: PermissionRow[] = [
  {
    capability: 'Connect / disconnect channels',
    roles: { admin: true, marketing: false, agent: false, analyst: false },
  },
  {
    capability: 'Manage team & roles',
    roles: { admin: true, marketing: false, agent: false, analyst: false },
  },
  {
    capability: 'View all conversations',
    roles: { admin: true, marketing: true, agent: false, analyst: true },
  },
  {
    capability: 'View assigned + unassigned conversations',
    roles: { admin: true, marketing: true, agent: true, analyst: true },
  },
  {
    capability: 'Reply to customers',
    roles: { admin: true, marketing: true, agent: true, analyst: false },
  },
  {
    capability: 'Assign conversations',
    roles: { admin: true, marketing: true, agent: false, analyst: false },
  },
  {
    capability: 'Sync channel history',
    roles: { admin: true, marketing: true, agent: false, analyst: false },
  },
  {
    capability: 'View webhook activity log',
    roles: { admin: true, marketing: false, agent: false, analyst: false },
  },
];
