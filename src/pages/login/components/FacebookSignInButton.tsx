import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { signInWithFacebook } from '@/services/auth';

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3Z" />
    </svg>
  );
}

export function FacebookSignInButton({ disabled }: { disabled?: boolean }) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);

    try {
      await signInWithFacebook(); // redirects away on success
    } catch (error) {
      toast.error(errorMessage(error));
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        variant="facebook"
        size="lg"
        className="mt-6 w-full"
        onClick={handleClick}
        loading={loading}
        disabled={disabled}
      >
        <FacebookMark />
        Continue with Facebook
      </Button>
      <p className="mt-2 text-center text-xs text-muted">
        Uses your name and email only. No Page access is requested here.
      </p>
    </>
  );
}
