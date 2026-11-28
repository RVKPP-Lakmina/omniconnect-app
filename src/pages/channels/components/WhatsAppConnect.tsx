import { useState, type ReactNode } from 'react';
import { FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { embeddedSignupConfigured } from '@/lib/fbSdk';
import { SandboxForm } from './SandboxForm';

type Tab = 'signup' | 'sandbox';

interface WhatsAppConnectProps {
  canManage: boolean;
  loading: boolean;
  onEmbeddedSignup: () => void;
  onSandboxConnected: () => unknown;
}

/** WhatsApp connect control: real Embedded Signup, or the clearly-labelled sandbox fallback. */
export function WhatsAppConnect({
  canManage,
  loading,
  onEmbeddedSignup,
  onSandboxConnected,
}: WhatsAppConnectProps) {
  const [tab, setTab] = useState<Tab>('signup');

  return (
    <div className="space-y-3">
      <div role="tablist" className="flex gap-1 rounded-lg bg-surface-2 p-1">
        <TabButton active={tab === 'signup'} onClick={() => setTab('signup')}>
          Embedded Signup
        </TabButton>
        <TabButton active={tab === 'sandbox'} onClick={() => setTab('sandbox')}>
          <span className="inline-flex items-center justify-center gap-1">
            <FlaskConical className="h-3 w-3" />
            Sandbox test number
          </span>
        </TabButton>
      </div>

      {tab === 'signup' ? (
        <>
          <Button
            className="w-full bg-wa text-white hover:opacity-90"
            disabled={!canManage || !embeddedSignupConfigured}
            loading={loading}
            onClick={onEmbeddedSignup}
          >
            Connect WhatsApp via Meta
          </Button>

          {!embeddedSignupConfigured && (
            <p className="text-xs text-warn">
              Set VITE_META_APP_ID and VITE_META_WA_CONFIG_ID to enable Embedded Signup. Without
              Tech Provider verification Meta limits this to app admins/testers; use the sandbox tab
              to test messaging.
            </p>
          )}
        </>
      ) : (
        <SandboxForm disabled={!canManage} onConnected={onSandboxConnected} />
      )}
    </div>
  );
}

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}

function TabButton({ active, onClick, children }: TabButtonProps) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'flex-1 rounded-md px-2 py-1.5 text-xs font-medium',
        active ? 'bg-surface text-ink shadow-sm' : 'text-muted',
      )}
    >
      {children}
    </button>
  );
}
