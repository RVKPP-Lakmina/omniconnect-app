import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ChannelIcon } from '@/components/common';
import { Button, Card, ErrorCard, Skeleton } from '@/components/ui';
import { PLATFORM_LABEL } from '@/constants/labels';
import { errorMessage } from '@/lib/api';
import { AssetRow } from './components/AssetRow';
import { DeclinedScopesNotice } from './components/DeclinedScopesNotice';
import { useAssetSelection } from './hooks/useAssetSelection';

/** Explicit confirmation: nothing is stored until the admin ticks the accounts to connect. */
export function SelectAssetsPage() {
  const { selectionId, selection, pickedIds, toggle, confirm, confirming } = useAssetSelection();
  const data = selection.data;

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 sm:p-8">
      <Link
        to="/channels"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to channels
      </Link>

      <header className="flex items-center gap-3">
        {data && <ChannelIcon platform={data.platform} size="lg" />}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Confirm what to connect</h1>
          <p className="text-sm text-muted">
            {data
              ? `${PLATFORM_LABEL[data.platform]}: choose the accounts OmniConnect may read and reply on.`
              : 'Loading what Meta returned…'}
          </p>
        </div>
      </header>

      {!selectionId && (
        <ErrorCard
          message="No selection in progress. Start from the Channels page."
          action={
            <Link to="/channels">
              <Button size="sm" variant="secondary">
                Go to Channels
              </Button>
            </Link>
          }
        />
      )}

      {selection.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {selection.error && (
        <ErrorCard
          title="This selection is no longer available"
          message={errorMessage(selection.error)}
          action={
            <Link to="/channels">
              <Button size="sm">Start again</Button>
            </Link>
          }
        />
      )}

      {data && (
        <>
          <DeclinedScopesNotice scopes={data.declinedScopes} />

          <Card className="divide-y divide-line">
            {data.assets.map((asset) => (
              <AssetRow
                key={asset.id}
                asset={asset}
                platform={data.platform}
                selected={pickedIds.has(asset.id)}
                onToggle={() => toggle(asset.id)}
              />
            ))}
          </Card>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Tokens are stored encrypted server-side. You can disconnect at any time.
            </p>
            <Button size="lg" disabled={!pickedIds.size} loading={confirming} onClick={confirm}>
              Connect {pickedIds.size || ''} selected
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
