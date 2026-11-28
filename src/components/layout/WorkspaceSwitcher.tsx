import { useSession } from '@/hooks';

export function WorkspaceSwitcher() {
  const { memberships, workspaceId, setWorkspaceId } = useSession();

  return (
    <div className="mb-4">
      <label
        htmlFor="workspace-switcher"
        className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted"
      >
        Workspace
      </label>
      <select
        id="workspace-switcher"
        value={workspaceId ?? ''}
        onChange={(event) => setWorkspaceId(event.target.value)}
        className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm font-medium"
      >
        {memberships.map((membership) => (
          <option key={membership.workspace_id} value={membership.workspace_id}>
            {membership.workspaces?.name}
          </option>
        ))}
      </select>
    </div>
  );
}
