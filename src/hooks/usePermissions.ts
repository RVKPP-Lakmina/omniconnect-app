import { permissions } from '@/lib/permissions';
import { useSession } from './useSession';

/** Role-bound capability flags for the active workspace, e.g. `const { canReply } = usePermissions()`. */
export function usePermissions() {
  const { role } = useSession();

  return {
    role,
    canManageChannels: permissions.manageChannels(role),
    canManageTeam: permissions.manageTeam(role),
    canAssign: permissions.assign(role),
    canReply: permissions.reply(role),
    canSync: permissions.sync(role),
    canViewActivity: permissions.viewActivity(role),
    canResolveUncertainSend: permissions.resolveUncertainSend(role),
  };
}
