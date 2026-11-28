import { supabase } from '@/lib/supabase';
import type { Account } from '@/types';

export async function fetchAccounts(workspaceId: string): Promise<Account[]> {
  const { data, error } = await supabase
    .from('connected_accounts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at');

  if (error) throw error;

  return data as Account[];
}
