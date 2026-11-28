import { NavLink } from 'react-router-dom';
import { Activity, Inbox, PlugZap, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { usePermissions } from '@/hooks';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  visible: boolean;
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { canViewActivity } = usePermissions();

  const items: NavItem[] = [
    { to: '/inbox', label: 'Inbox', icon: Inbox, visible: true },
    { to: '/channels', label: 'Channels', icon: PlugZap, visible: true },
    { to: '/team', label: 'Team', icon: Users, visible: true },
    { to: '/activity', label: 'Activity log', icon: Activity, visible: canViewActivity },
  ];

  return (
    <nav aria-label="Primary" className="flex flex-1 flex-col gap-1">
      {items
        .filter((item) => item.visible)
        .map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-soft text-brand'
                  : 'text-muted hover:bg-surface-2 hover:text-ink',
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
    </nav>
  );
}
