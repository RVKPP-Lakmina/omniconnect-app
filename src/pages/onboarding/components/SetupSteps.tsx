import { Building2, PlugZap, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

interface Step {
  icon: LucideIcon;
  title: string;
  body: string;
  active?: boolean;
}

const STEPS: Step[] = [
  {
    icon: Building2,
    title: 'Create workspace',
    body: 'An isolated space for your team and channels.',
    active: true,
  },
  {
    icon: PlugZap,
    title: 'Connect a channel',
    body: "Facebook, Instagram or WhatsApp, using Meta's official login.",
  },
  { icon: Users, title: 'Invite your team', body: 'Give each person the right role.' },
];

export function SetupSteps() {
  return (
    <ol className="grid gap-3 sm:grid-cols-3" aria-label="Setup steps">
      {STEPS.map(({ icon: Icon, title, body, active }, index) => (
        <li
          key={title}
          className={cn(
            'rounded-xl border p-4',
            active ? 'border-brand bg-brand-soft' : 'border-line bg-surface',
          )}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span
              className={cn(
                'grid h-6 w-6 place-items-center rounded-full text-xs',
                active ? 'bg-brand text-brand-ink' : 'bg-surface-2 text-muted',
              )}
            >
              {active ? <Icon className="h-3.5 w-3.5" /> : index + 1}
            </span>
            {title}
          </div>
          <p className="mt-2 text-xs text-muted">{body}</p>
        </li>
      ))}
    </ol>
  );
}
