import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common';
import { Card, ErrorCard, Skeleton } from '@/components/ui';
import { useMembers, usePermissions, useSession } from '@/hooks';
import { errorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { manageMember } from '@/services/members';
import type { Role } from '@/types';
import { AddMemberForm } from './components/AddMemberForm';
import { MemberRow } from './components/MemberRow';
import { RolePermissionMatrix } from './components/RolePermissionMatrix';

export function TeamPage() {
  const { workspaceId, user } = useSession();
  const { canManageTeam } = usePermissions();
  const members = useMembers();
  const queryClient = useQueryClient();

  /** Runs a membership change, reporting errors as toasts. Resolves true on success. */
  async function runChange(change: Parameters<typeof manageMember>[0]): Promise<boolean> {
    try {
      await manageMember(change);
      await queryClient.invalidateQueries({ queryKey: queryKeys.members(workspaceId) });

      return true;
    } catch (error) {
      toast.error(errorMessage(error));

      return false;
    }
  }

  async function handleAdd(email: string, role: Role) {
    const added = await runChange({ workspaceId: workspaceId!, email, role });

    if (added) toast.success(`${email} added`);

    return added;
  }

  function handleRemove(email: string, role: Role) {
    if (!confirm(`Remove ${email} from this workspace?`)) return;

    void runChange({ workspaceId: workspaceId!, email, role, remove: true });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
      <PageHeader
        title="Team"
        description="Roles are enforced in the database, not just hidden in the UI."
      />

      {canManageTeam && <AddMemberForm onAdd={handleAdd} />}

      <Card className="divide-y divide-line">
        {members.isLoading && (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}

        {members.error && (
          <div className="p-4">
            <ErrorCard message={errorMessage(members.error)} />
          </div>
        )}

        {(members.data ?? []).map((member) => {
          const isCurrentUser = member.user_id === user?.id;

          return (
            <MemberRow
              key={member.user_id}
              member={member}
              isCurrentUser={isCurrentUser}
              canEdit={canManageTeam && !isCurrentUser}
              onChangeRole={(role) =>
                void runChange({ workspaceId: workspaceId!, email: member.email, role })
              }
              onRemove={() => handleRemove(member.email, member.role)}
            />
          );
        })}
      </Card>

      <RolePermissionMatrix />
    </div>
  );
}
