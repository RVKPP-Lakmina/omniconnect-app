import { CHANNEL_SCOPES, SCOPE_INFO } from '@/constants/scopes';
import type { Platform } from '@/types';

/** The Meta permissions a channel requests, each with a plain-language tooltip. */
export function ScopeChips({ platform }: { platform: Platform }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Permissions requested">
      {CHANNEL_SCOPES[platform].map((scope) => (
        <li key={scope}>
          <span
            title={SCOPE_INFO[scope]}
            className="cursor-help rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-muted"
          >
            {scope}
          </span>
        </li>
      ))}
    </ul>
  );
}
