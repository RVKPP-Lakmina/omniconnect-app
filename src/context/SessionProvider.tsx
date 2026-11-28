import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { queryKeys } from '@/lib/queryKeys';
import { fetchMemberships } from '@/services/workspaces';
import { SessionContext, type SessionContextValue } from './sessionContext';

// Only the *selected workspace id* is remembered locally. It is not sensitive and not a token.
const WORKSPACE_STORAGE_KEY = 'omniconnect.workspace';

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [pickedWorkspaceId, setPickedWorkspaceId] = useState<string | null>(() =>
    localStorage.getItem(WORKSPACE_STORAGE_KEY),
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);

      // Never show one user's cached data to the next person who signs in.
      if (!nextSession) queryClient.clear();
    });

    return () => subscription.subscription.unsubscribe();
  }, [queryClient]);

  const userId = session?.user.id;

  const membershipsQuery = useQuery({
    queryKey: queryKeys.memberships(userId),
    enabled: Boolean(userId),
    queryFn: () => fetchMemberships(userId!),
  });

  const memberships = useMemo(() => membershipsQuery.data ?? [], [membershipsQuery.data]);
  const activeMembership =
    memberships.find((m) => m.workspace_id === pickedWorkspaceId) ?? memberships[0] ?? null;

  const setWorkspaceId = useCallback((id: string) => {
    localStorage.setItem(WORKSPACE_STORAGE_KEY, id);
    setPickedWorkspaceId(id);
  }, []);

  const { refetch } = membershipsQuery;

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      authLoading,
      memberships,
      membershipsLoading: Boolean(userId) && membershipsQuery.isLoading,
      workspaceId: activeMembership?.workspace_id ?? null,
      workspaceName: activeMembership?.workspaces?.name ?? '',
      role: activeMembership?.role ?? null,
      setWorkspaceId,
      refreshMemberships: refetch,
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [
      session,
      authLoading,
      memberships,
      activeMembership,
      userId,
      membershipsQuery.isLoading,
      setWorkspaceId,
      refetch,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
