import { PageHeader } from '@/components/common';
import { Card, EmptyState, ErrorCard, Skeleton } from '@/components/ui';
import { usePermissions, useRealtimeInvalidation, useSession, useWebhookEvents } from '@/hooks';
import { errorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { WebhookEventsTable } from './components/WebhookEventsTable';

/** Webhook delivery log: proves signature verification, dedupe and outcomes live. Admin-only (RLS). */
export function ActivityPage() {
  const { workspaceId } = useSession();
  const { canViewActivity } = usePermissions();
  const events = useWebhookEvents();

  useRealtimeInvalidation(
    'webhooks',
    workspaceId,
    [{ table: 'webhook_events', invalidate: queryKeys.webhookEvents(workspaceId) }],
    canViewActivity,
  );

  if (!canViewActivity) {
    return (
      <div className="p-8">
        <ErrorCard
          title="Admins only"
          message="The webhook log contains raw customer payloads, so only workspace admins can open it."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <PageHeader
        title="Activity log"
        description={
          <>
            Every Meta webhook delivery for this workspace. Requests with an invalid{' '}
            <span className="font-mono text-xs">x-hub-signature-256</span> are rejected before
            reaching this table; identical redeliveries are de-duplicated.
          </>
        }
      />

      <Card className="overflow-x-auto">
        {events.isLoading && (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        )}

        {events.error && (
          <div className="p-4">
            <ErrorCard message={errorMessage(events.error)} />
          </div>
        )}

        {events.isSuccess && events.data.length === 0 && (
          <EmptyState
            title="No webhook events yet"
            body="Once a connected account receives a message or comment, the delivery shows up here in real time."
          />
        )}

        {events.isSuccess && events.data.length > 0 && <WebhookEventsTable events={events.data} />}
      </Card>
    </div>
  );
}
