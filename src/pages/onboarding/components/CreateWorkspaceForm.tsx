import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Input } from '@/components/ui';
import { useSession } from '@/hooks';
import { errorMessage } from '@/lib/api';
import { createWorkspace } from '@/services/workspaces';

const MIN_NAME_LENGTH = 2;

export function CreateWorkspaceForm() {
  const { setWorkspaceId, refreshMemberships } = useSession();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);

    try {
      const workspaceId = await createWorkspace(name);

      setWorkspaceId(workspaceId);
      await refreshMemberships();
      toast.success('Workspace created. Now connect your first channel.');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <Input
        id="workspace-name"
        label="Workspace name"
        placeholder="e.g. Barracks Clothing"
        required
        minLength={MIN_NAME_LENGTH}
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />

      <Button
        type="submit"
        size="lg"
        loading={busy}
        disabled={name.trim().length < MIN_NAME_LENGTH}
      >
        <Check className="h-4 w-4" />
        Create workspace
      </Button>
    </form>
  );
}
