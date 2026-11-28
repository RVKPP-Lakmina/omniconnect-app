import { Navigate, Route, Routes } from 'react-router-dom';
import { FullScreenLoader } from '@/components/common';
import { AppShell } from '@/components/layout';
import { useSession } from '@/hooks';
import { ActivityPage } from '@/pages/activity';
import { ChannelsPage } from '@/pages/channels';
import { InboxPage } from '@/pages/inbox';
import { DataDeletionPage, PrivacyPage, TermsPage } from '@/pages/legal';
import { LoginPage } from '@/pages/login';
import { OnboardingPage } from '@/pages/onboarding';
import { SelectAssetsPage } from '@/pages/select-assets';
import { TeamPage } from '@/pages/team';

export function App() {
  return (
    <Routes>
      {/* Public pages: Meta App Review needs a reachable privacy policy and deletion instructions. */}
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/data-deletion" element={<DataDeletionPage />} />

      <Route path="*" element={<AuthGate />} />
    </Routes>
  );
}

/** Decides what a visitor sees: loader → sign in → create a workspace → the app. */
function AuthGate() {
  const { session, authLoading, memberships, membershipsLoading } = useSession();

  if (authLoading || (session && membershipsLoading)) return <FullScreenLoader />;

  if (!session) return <LoginPage />;

  if (memberships.length === 0) return <OnboardingPage />;

  return <AuthenticatedRoutes />;
}

function AuthenticatedRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/inbox" replace />} />
        <Route path="inbox" element={<InboxPage />} />
        <Route path="inbox/:conversationId" element={<InboxPage />} />
        <Route path="channels" element={<ChannelsPage />} />
        <Route path="channels/select" element={<SelectAssetsPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="*" element={<Navigate to="/inbox" replace />} />
      </Route>
    </Routes>
  );
}
