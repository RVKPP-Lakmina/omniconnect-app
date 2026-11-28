// Pure Web-Crypto helpers (no Deno globals) so they run in Deno Edge Functions AND in vitest/Node.
const enc = new TextEncoder();

export function toHex(buf: ArrayBuffer | Uint8Array): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(value)));
}

/** Cryptographically random hex token (256 bits). Used for OAuth `state`. */
export function randomToken(bytes = 32): string {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

/**
 * Verify Meta's `x-hub-signature-256` against the RAW, unparsed request body.
 * `crypto.subtle.verify` performs the MAC comparison in constant time.
 */
export async function verifyMetaSignature(
  rawBody: string,
  header: string | null,
  appSecret: string,
): Promise<boolean> {
  if (!header || !header.startsWith('sha256=')) return false;

  const hex = header.slice('sha256='.length);

  if (!/^[0-9a-f]{64}$/i.test(hex)) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const sig = new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)));

  return crypto.subtle.verify('HMAC', key, sig, enc.encode(rawBody));
}

/** Constant-time string equality (for the webhook verify token). Only length can leak. */
export function timingSafeEqual(a: string, b: string): boolean {
  const x = enc.encode(a),
    y = enc.encode(b);
  let diff = x.length ^ y.length;

  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);

  return diff === 0;
}

const b64urlToBytes = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s.replaceAll('-', '+').replaceAll('_', '/') + pad);

  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

/** Parse + verify a Meta `signed_request` (Data Deletion callback). Returns the payload, or null if invalid. */
export async function parseSignedRequest(
  signed: string,
  appSecret: string,
): Promise<Record<string, unknown> | null> {
  const [sig, payload] = signed.split('.');

  if (!sig || !payload) return null;

  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  // Meta signs the base64url payload string itself.
  const ok = await crypto.subtle.verify('HMAC', key, b64urlToBytes(sig), enc.encode(payload));

  if (!ok) return null;

  try {
    return JSON.parse(new TextDecoder().decode(b64urlToBytes(payload)));
  } catch {
    return null;
  }
}
