import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '@/components/common';

interface LegalLayoutProps {
  title: string;
  children: ReactNode;
}

const BODY_STYLES =
  'space-y-4 text-[15px] leading-relaxed text-muted [&_b]:text-ink [&_h2]:pt-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc';

/** Shared page frame for the public Privacy, Terms and Data-deletion pages. */
export function LegalLayout({ title, children }: LegalLayoutProps) {
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-10">
      <Link to="/" aria-label="OmniConnect home">
        <Logo />
      </Link>

      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <div className={BODY_STYLES}>{children}</div>

      <p className="border-t border-line pt-4 text-xs text-muted">Last updated 28 November 2026</p>
    </div>
  );
}
