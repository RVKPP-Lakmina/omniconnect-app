import { useState, type FormEvent } from 'react';
import { Button, Input } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { signInWithEmail, signUpWithEmail } from '@/services/auth';

export type AuthMode = 'signin' | 'signup';

interface EmailAuthFormProps {
  mode: AuthMode;
  disabled?: boolean;
}

export function EmailAuthForm({ mode, disabled }: EmailAuthFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isSignUp = mode === 'signup';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');

    try {
      if (isSignUp) {
        const signedIn = await signUpWithEmail({ email, password, fullName });

        if (!signedIn) setNotice('Check your inbox to confirm your email, then sign in.');
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {isSignUp && (
        <Input
          id="full-name"
          label="Full name"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
      )}

      <Input
        id="email"
        type="email"
        label="Email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <Input
        id="password"
        type="password"
        label="Password"
        required
        minLength={8}
        autoComplete={isSignUp ? 'new-password' : 'current-password'}
        hint={isSignUp ? 'At least 8 characters.' : undefined}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-lg bg-brand-soft p-3 text-sm text-brand">
          {notice}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={disabled}>
        {isSignUp ? 'Create account' : 'Sign in'}
      </Button>
    </form>
  );
}
