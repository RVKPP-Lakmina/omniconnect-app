import { db, ok } from './db.ts';
import { HttpError } from './http.ts';

export type Role = 'admin' | 'marketing' | 'agent' | 'analyst';

/** Authenticate the caller's Supabase JWT and verify workspace membership + role. */
export async function requireMember(req: Request, workspaceId: unknown, roles?: Role[]) {
  if (typeof workspaceId !== 'string') throw new HttpError('Select a workspace');

  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');

  if (!token) throw new HttpError('Sign in first', 401);

  const { data, error } = await db.auth.getUser(token);

  if (error || !data.user) throw new HttpError('Session expired. Sign in again.', 401);

  const member = ok(
    await db
      .from('workspace_members')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('user_id', data.user.id)
      .maybeSingle(),
  );

  if (!member) throw new HttpError('You are not a member of this workspace', 403);

  if (roles && !roles.includes(member.role))
    throw new HttpError('Your role does not permit this action', 403);

  return {
    user: data.user,
    member: member as { user_id: string; role: Role; display_name: string; workspace_id: string },
  };
}
