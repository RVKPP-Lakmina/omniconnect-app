import { useContext } from 'react';
import { SessionContext } from '@/context/sessionContext';

/** Auth session + the active workspace and the user's role in it. */
export function useSession() {
  const value = useContext(SessionContext);

  if (!value) throw new Error('useSession must be used inside <SessionProvider>');

  return value;
}
