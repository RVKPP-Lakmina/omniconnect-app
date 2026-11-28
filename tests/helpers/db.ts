import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Minimal stand-ins for the Supabase-managed pieces our migrations depend on. */
const SUPABASE_STUBS = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema vault;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table vault.secrets (id uuid primary key default gen_random_uuid(), name text, secret text, description text);
  create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
  create function vault.create_secret(s text, n text, d text) returns uuid language sql as $$
    insert into vault.secrets(secret, name, description) values (s, n, d) returning id $$;
  create publication supabase_realtime;
  grant usage on schema public, auth to anon, authenticated, service_role;
`;

export async function freshDb() {
  const db = new PGlite();

  await db.exec(SUPABASE_STUBS);

  for (const f of ['0001_schema.sql', '0002_rls.sql', '0003_rpcs.sql', '0004_rate_limits.sql']) {
    await db.exec(readFileSync(join(root, 'supabase', 'migrations', f), 'utf8'));
  }

  return db;
}

/** Run `fn` as an authenticated end-user (RLS applies), restoring the superuser afterwards. */
export async function asUser<T>(db: PGlite, userId: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(
    `set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`,
  );

  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

export async function asService<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  await db.exec('set role service_role');

  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}

export async function seedUser(db: PGlite, email: string): Promise<string> {
  const r = await db.query<{ id: string }>(
    `insert into auth.users(email) values ($1) returning id`,
    [email],
  );

  return r.rows[0].id;
}
