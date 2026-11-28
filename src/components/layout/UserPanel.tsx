import { LogOut, Moon, Sun } from 'lucide-react';
import { InitialsAvatar } from '@/components/common';
import { Badge } from '@/components/ui';
import { ROLE_LABEL } from '@/constants/labels';
import { useSession, useTheme } from '@/hooks';

const ACTION_BUTTON =
  'flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-line text-xs text-muted hover:bg-surface-2';

/** Signed-in user, their role, theme toggle and sign-out. Sits at the bottom of the sidebar. */
export function UserPanel() {
  const { user, role, signOut } = useSession();
  const { isDark, toggle } = useTheme();
  const displayName = user?.user_metadata?.full_name ?? user?.email ?? '?';

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex items-center gap-3">
        <InitialsAvatar name={displayName} size="sm" tone="brand" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium">{displayName}</p>
          {role && (
            <Badge tone="brand" className="mt-0.5">
              {ROLE_LABEL[role]}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <button onClick={toggle} className={ACTION_BUTTON} aria-label="Toggle dark mode">
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {isDark ? 'Light' : 'Dark'}
        </button>
        <button onClick={() => void signOut()} className={ACTION_BUTTON}>
          <LogOut className="h-4 w-4" aria-hidden />
          Sign out
        </button>
      </div>
    </div>
  );
}
