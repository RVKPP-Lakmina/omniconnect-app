import { useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { Button, Card, Input, Select } from '@/components/ui';
import { ROLE_LABEL, ROLES } from '@/constants/labels';
import type { Role } from '@/types';

interface AddMemberFormProps {
  /** Resolves true when the member was added. */
  onAdd: (email: string, role: Role) => Promise<boolean>;
}

export function AddMemberForm({ onAdd }: AddMemberFormProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('agent');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);

    try {
      if (await onAdd(email, role)) setEmail('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="font-semibold">Add a teammate</h2>
      <p className="mt-1 text-xs text-muted">
        They must have created an OmniConnect account with this email first.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            id="member-email"
            type="email"
            label="Email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <label className="space-y-1.5">
          <span className="block text-[13px] font-medium">Role</span>
          <Select
            className="h-10 w-full sm:w-44"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABEL[value]}
              </option>
            ))}
          </Select>
        </label>

        <Button type="submit" loading={busy} disabled={!email}>
          <UserPlus className="h-4 w-4" />
          Add
        </Button>
      </form>
    </Card>
  );
}
