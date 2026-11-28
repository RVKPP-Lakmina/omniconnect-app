import { supabase } from '@/lib/supabase';
import type { Membership } from '@/types';

export async function fetchMemberships(userId: string): Promise<Membership[]> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('workspace_id, role, display_name, workspaces(name)')
    .eq('user_id', userId);

  if (error) throw error;

  return (data ?? []) as unknown as Membership[];
}

/** Creates a workspace owned by the current user and returns its id. */
export async function createWorkspace(name: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_workspace', { p_name: name });

  if (error) throw error;

  return data as string;
}
