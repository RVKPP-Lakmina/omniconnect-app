import { Logo } from '@/components/common';
import { Card } from '@/components/ui';
import { useSession } from '@/hooks';
import { CreateWorkspaceForm } from './components/CreateWorkspaceForm';
import { SetupSteps } from './components/SetupSteps';

export function OnboardingPage() {
  const { user, signOut } = useSession();

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-8 p-6">
      <Logo />
      <SetupSteps />

      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">Name your workspace</h1>
        <p className="mt-1 text-sm text-muted">
          You'll be its administrator. Every channel, conversation and teammate belongs to exactly
          one workspace and is invisible to all others.
        </p>

        <CreateWorkspaceForm />

        <button className="mt-4 text-xs text-muted hover:underline" onClick={() => void signOut()}>
          Sign out ({user?.email})
        </button>
      </Card>
    </div>
  );
}
