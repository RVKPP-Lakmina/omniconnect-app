import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { Membership, Role } from '@/types';

export interface SessionContextValue {
  session: Session | null;
  user: User | null;
  authLoading: boolean;
  memberships: Membership[];
  membershipsLoading: boolean;
  /** The active workspace (the one the UI is currently scoped to). */
  workspaceId: string | null;
  workspaceName: string;
  /** The current user's role in the active workspace. */
  role: Role | null;
  setWorkspaceId: (id: string) => void;
  refreshMemberships: () => Promise<unknown>;
  signOut: () => Promise<void>;
}

export const SessionContext = createContext<SessionContextValue | null>(null);
