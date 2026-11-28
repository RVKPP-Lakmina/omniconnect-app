import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSession } from '@/hooks';
import { errorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { confirmAssets, getAssetSelection } from '@/services/channels';

/** State for the "confirm which Pages / accounts to connect" screen. */
export function useAssetSelection() {
  const { workspaceId } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const selectionId = params.get('selection');

  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);

  const selection = useQuery({
    queryKey: queryKeys.assetSelection(selectionId),
    enabled: Boolean(selectionId && workspaceId),
    retry: false,
    queryFn: () => getAssetSelection(workspaceId!, selectionId!),
  });

  function toggle(assetId: string) {
    setPickedIds((current) => {
      const next = new Set(current);

      if (next.has(assetId)) next.delete(assetId);
      else next.add(assetId);

      return next;
    });
  }

  async function confirm() {
    setConfirming(true);

    try {
      const result = await confirmAssets(workspaceId!, selectionId!, [...pickedIds]);

      toast.success(`Connected ${result.connected.join(', ')}`);
      result.failed.forEach((failure) => toast.error(`${failure.name}: ${failure.error}`));
      navigate('/channels?connected=1', { replace: true });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setConfirming(false);
    }
  }

  return { selectionId, selection, pickedIds, toggle, confirm, confirming };
}
