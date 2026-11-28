import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Visible label. When set, the input is wrapped in a `<label>` for accessibility. */
  label?: string;
  hint?: string;
}

export function Input({ className, label, hint, id, ...props }: InputProps) {
  const field = (
    <input
      id={id}
      className={cn(
        'h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted/70 focus-visible:border-brand',
        className,
      )}
      {...props}
    />
  );

  if (!label) return field;

  return (
    <label className="block space-y-1.5" htmlFor={id}>
      <span className="text-[13px] font-medium text-ink">{label}</span>
      {field}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}
