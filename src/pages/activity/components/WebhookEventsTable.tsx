import { ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui';
import type { WebhookEvent } from '@/types';
import { OutcomeBadge } from './OutcomeBadge';

const HEADERS = ['Received', 'Object', 'Signature', 'Outcome'];

export function WebhookEventsTable({ events }: { events: WebhookEvent[] }) {
  return (
    <table className="w-full min-w-[36rem] text-sm">
      <thead>
        <tr className="border-b border-line text-left text-xs text-muted">
          {HEADERS.map((header) => (
            <th key={header} className="p-3 font-medium">
              {header}
            </th>
          ))}
        </tr>
      </thead>

      <tbody className="divide-y divide-line">
        {events.map((event) => (
          <tr key={event.id}>
            <td className="p-3 text-xs text-muted">
              {new Date(event.received_at).toLocaleString()}
            </td>
            <td className="p-3 font-mono text-xs">{event.object}</td>
            <td className="p-3">
              <Badge tone="ok">
                <ShieldCheck className="h-3 w-3" />
                Verified
              </Badge>
            </td>
            <td className="p-3">
              <OutcomeBadge outcome={event.outcome} />
              {event.error && <p className="mt-1 text-[11px] text-bad">{event.error}</p>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
