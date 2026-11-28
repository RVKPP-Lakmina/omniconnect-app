import { supabase } from '@/lib/supabase';

/** Application sign-in only. Channel (Page / WhatsApp) authorization is a separate flow. */

interface SignUpInput {
  email: string;
  password: string;
  fullName?: string;
}

/** Returns true when a session was created immediately (false = email confirmation required). */
export async function signUpWithEmail({
  email,
  password,
  fullName,
}: SignUpInput): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName || undefined }, emailRedirectTo: location.origin },
  });

  if (error) throw error;

  return Boolean(data.session);
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) throw error;
}

/** Identity scopes only (name + email). No Page or messaging permissions are requested here. */
export async function signInWithFacebook() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'facebook',
    options: { redirectTo: location.origin, scopes: 'email,public_profile' },
  });

  if (error) throw error;
}
