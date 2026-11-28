import { Select } from '@/components/ui';
import type { Account, ConversationKind, ConversationStatus, InboxFilters } from '@/types';

interface InboxFilterBarProps {
  filters: InboxFilters;
  accounts: Account[];
  onChange: (filters: InboxFilters) => void;
}

export function InboxFilterBar({ filters, accounts, onChange }: InboxFilterBarProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Select
        aria-label="Channel"
        value={filters.account}
        onChange={(e) => onChange({ ...filters, account: e.target.value })}
      >
        <option value="all">All channels</option>
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.display_name}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Type"
        value={filters.kind}
        onChange={(e) => onChange({ ...filters, kind: e.target.value as ConversationKind | 'all' })}
      >
        <option value="all">DMs &amp; comments</option>
        <option value="dm">Direct messages</option>
        <option value="comment">Comments</option>
      </Select>

      <Select
        aria-label="Status"
        value={filters.status}
        onChange={(e) =>
          onChange({ ...filters, status: e.target.value as ConversationStatus | 'all' })
        }
      >
        <option value="open">Open</option>
        <option value="pending">Pending</option>
        <option value="resolved">Resolved</option>
        <option value="all">All statuses</option>
      </Select>

      <label className="flex h-9 items-center gap-2 rounded-lg border border-line px-2.5 text-sm">
        <input
          type="checkbox"
          className="accent-[var(--brand)]"
          checked={filters.mine}
          onChange={(e) => onChange({ ...filters, mine: e.target.checked })}
        />
        Assigned to me
      </label>
    </div>
  );
}
