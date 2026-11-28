import { supabase } from '@/lib/supabase';
import type { Member, Role } from '@/types';

export async function fetchMembers(workspaceId: string): Promise<Member[]> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('user_id, role, display_name, email')
    .eq('workspace_id', workspaceId)
    .order('created_at');

  if (error) throw error;

  return data as Member[];
}

interface ManageMemberInput {
  workspaceId: string;
  email: string;
  role: Role;
  remove?: boolean;
}

/** Add, re-role or remove a member. The database re-checks that the caller is an admin. */
export async function manageMember({
  workspaceId,
  email,
  role,
  remove = false,
}: ManageMemberInput) {
  const { error } = await supabase.rpc('manage_member', {
    p_workspace: workspaceId,
    p_email: email,
    p_role: role,
    p_remove: remove,
  });

  if (error) throw error;
}
