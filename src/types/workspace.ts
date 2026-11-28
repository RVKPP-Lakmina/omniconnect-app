import type { Role } from './role';

/** The current user's membership in a workspace (used to pick the active workspace). */
export interface Membership {
  workspace_id: string;
  role: Role;
  display_name: string;
  workspaces: { name: string } | null;
}

/** A person in a workspace's team list. */
export interface Member {
  user_id: string;
  role: Role;
  display_name: string;
  email: string;
}
