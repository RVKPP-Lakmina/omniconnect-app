import { useState } from 'react';
import { Logo } from '@/components/common';
import { ErrorCard } from '@/components/ui';
import { configured } from '@/lib/supabase';
import { BrandPanel } from './components/BrandPanel';
import { EmailAuthForm, type AuthMode } from './components/EmailAuthForm';
import { FacebookSignInButton } from './components/FacebookSignInButton';
import { LegalLinks } from './components/LegalLinks';

export function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const isSignIn = mode === 'signin';

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <BrandPanel />

      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            {isSignIn ? 'Sign in to OmniConnect' : 'Create your account'}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            This signs you in to the <b className="font-medium text-ink">application</b>. You'll
            connect Facebook, Instagram and WhatsApp channels afterwards, inside a workspace.
          </p>

          {!configured && (
            <div className="mt-5">
              <ErrorCard
                title="Backend not configured"
                message="Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (see .env.example)."
              />
            </div>
          )}

          <FacebookSignInButton disabled={!configured} />

          <div
            className="my-6 flex items-center gap-3 text-xs text-muted"
            role="separator"
            aria-label="or"
          >
            <span className="h-px flex-1 bg-line" />
            or with email
            <span className="h-px flex-1 bg-line" />
          </div>

          {/* Remount on mode change so typed values and errors reset. */}
          <EmailAuthForm key={mode} mode={mode} disabled={!configured} />

          <p className="mt-6 text-center text-sm text-muted">
            {isSignIn ? 'New here?' : 'Already have an account?'}{' '}
            <button
              className="font-medium text-brand hover:underline"
              onClick={() => setMode(isSignIn ? 'signup' : 'signin')}
            >
              {isSignIn ? 'Create an account' : 'Sign in'}
            </button>
          </p>

          <LegalLinks />
        </div>
      </section>
    </div>
  );
}
