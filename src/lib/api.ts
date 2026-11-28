import { supabase } from './supabase';

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public body?: unknown,
  ) {
    super(message);
  }
}

/** Invoke an Edge Function; surface the server's JSON `error` message instead of a generic one. */
export async function invoke<T = unknown>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });

  if (error) {
    // FunctionsHttpError carries the Response; non-2xx JSON bodies hold our message.
    const res = (error as { context?: Response }).context;
    let message = error.message,
      parsed: unknown;

    try {
      parsed = await res?.clone().json();
      message = (parsed as { error?: string })?.error ?? message;
    } catch {
      /* keep generic message */
    }

    throw new ApiError(message, res?.status, parsed);
  }

  if (data && typeof data === 'object' && 'error' in data && (data as { error?: string }).error) {
    throw new ApiError(String((data as { error: string }).error));
  }

  return data as T;
}

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong';
