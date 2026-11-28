// Facebook JS SDK loader + WhatsApp Embedded Signup. Only the PUBLIC app id / config id are used here.
// The authorization `code` is handed straight to our Edge Function; no token is ever received or stored client-side.
declare global {
  interface Window {
    FB?: {
      init(o: Record<string, unknown>): void;
      login(
        cb: (r: { authResponse?: { code?: string } | null; status?: string }) => void,
        opts: Record<string, unknown>,
      ): void;
    };
    fbAsyncInit?: () => void;
  }
}

const APP_ID = import.meta.env.VITE_META_APP_ID as string | undefined;
const VERSION = (import.meta.env.VITE_META_GRAPH_VERSION as string | undefined) ?? 'v23.0';

export const WA_CONFIG_ID = import.meta.env.VITE_META_WA_CONFIG_ID as string | undefined;

export const embeddedSignupConfigured = Boolean(APP_ID && WA_CONFIG_ID);

let loading: Promise<void> | null = null;

export function loadFbSdk(): Promise<void> {
  if (!APP_ID) return Promise.reject(new Error('VITE_META_APP_ID is not configured.'));

  if (window.FB) return Promise.resolve();

  loading ??= new Promise<void>((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB!.init({ appId: APP_ID, autoLogAppEvents: true, xfbml: false, version: VERSION });
      resolve();
    };
    const s = document.createElement('script');

    s.src = 'https://connect.facebook.net/en_US/sdk.js';
    s.async = true;
    s.defer = true;
    s.crossOrigin = 'anonymous';
    s.onerror = () => {
      loading = null;
      reject(new Error('Could not load the Facebook SDK. Disable content blockers and retry.'));
    };
    document.head.appendChild(s);
  });

  return loading;
}

export interface EmbeddedSignupResult {
  code: string;
  wabaId?: string;
  phoneNumberId?: string;
}

/** Launch Meta's WhatsApp Embedded Signup popup (FB.login with config_id + response_type: 'code'). */
export async function startEmbeddedSignup(): Promise<EmbeddedSignupResult> {
  if (!WA_CONFIG_ID) throw new Error('VITE_META_WA_CONFIG_ID is not configured.');

  await loadFbSdk();
  let wabaId: string | undefined,
    phoneNumberId: string | undefined,
    cancelled = false;

  // The popup reports the chosen WABA / phone via postMessage from facebook.com.
  const onMessage = (event: MessageEvent) => {
    if (!/^https:\/\/(www|web)\.facebook\.com$/.test(event.origin)) return;

    try {
      const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;

      if (data?.type !== 'WA_EMBEDDED_SIGNUP') return;

      if (data.event === 'FINISH' || data.event === 'FINISH_ONLY_WABA') {
        wabaId = data.data?.waba_id;
        phoneNumberId = data.data?.phone_number_id;
      } else if (data.event === 'CANCEL') cancelled = true;
    } catch {
      /* not our message */
    }
  };

  window.addEventListener('message', onMessage);

  try {
    const code = await new Promise<string>((resolve, reject) => {
      window.FB!.login(
        (r) => {
          const c = r.authResponse?.code;

          if (c) {
            resolve(c);
          } else {
            reject(
              new Error(
                cancelled ? 'Signup cancelled.' : 'Meta did not return an authorization code.',
              ),
            );
          }
        },
        {
          config_id: WA_CONFIG_ID,
          response_type: 'code',
          override_default_response_type: true,
          extras: { setup: {}, featureType: '', sessionInfoVersion: '3' },
        },
      );
    });

    await new Promise((r) => setTimeout(r, 800)); // the session message can trail the callback slightly

    return { code, wabaId, phoneNumberId };
  } finally {
    window.removeEventListener('message', onMessage);
  }
}
