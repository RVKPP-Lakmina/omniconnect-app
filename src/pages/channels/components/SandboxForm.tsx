import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Input } from '@/components/ui';
import { useSession } from '@/hooks';
import { errorMessage } from '@/lib/api';
import { connectSandboxNumber } from '@/services/channels';

interface SandboxFormProps {
  disabled: boolean;
  onConnected: () => unknown;
}

/** Meta Sandbox test-number fallback. Only ids are entered; the token is a server-side secret. */
export function SandboxForm({ disabled, onConnected }: SandboxFormProps) {
  const { workspaceId } = useSession();
  const [wabaId, setWabaId] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleConnect() {
    setSaving(true);

    try {
      const result = await connectSandboxNumber({
        workspaceId: workspaceId!,
        wabaId: wabaId.trim(),
        phoneNumberId: phoneNumberId.trim(),
      });

      toast.success(`Sandbox number ${result.phone} connected`);
      setWabaId('');
      setPhoneNumberId('');
      await onConnected();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
      <p className="text-xs text-muted">
        <b className="text-ink">Meta Sandbox test number.</b> For testing before Business
        verification. Copy both IDs from <i>WhatsApp → API Setup</i>. The access token is configured
        on the server and is never entered here.
      </p>

      <Input
        id="sandbox-waba"
        aria-label="WhatsApp Business Account ID"
        placeholder="WhatsApp Business Account ID"
        inputMode="numeric"
        className="font-mono text-xs"
        value={wabaId}
        onChange={(e) => setWabaId(e.target.value)}
      />

      <Input
        id="sandbox-phone"
        aria-label="Phone Number ID"
        placeholder="Phone Number ID"
        inputMode="numeric"
        className="font-mono text-xs"
        value={phoneNumberId}
        onChange={(e) => setPhoneNumberId(e.target.value)}
      />

      <Button
        className="w-full"
        variant="secondary"
        disabled={disabled || !wabaId || !phoneNumberId}
        loading={saving}
        onClick={handleConnect}
      >
        Verify &amp; connect test number
      </Button>
    </div>
  );
}
