import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { asService, asUser, freshDb, seedUser } from './helpers/db';

let db: PGlite;
let admin: string,
  marketing: string,
  agent: string,
  otherAgent: string,
  analyst: string,
  outsider: string;
let wsA: string, wsB: string, adminB: string;
let accA: string, accB: string, convOpen: string, convAssigned: string;

beforeAll(async () => {
  db = await freshDb();
  [admin, marketing, agent, otherAgent, analyst, outsider, adminB] = await Promise.all(
    ['admin', 'mkt', 'agent', 'agent2', 'analyst', 'out', 'adminb'].map((n) =>
      seedUser(db, `${n}@x.test`),
    ),
  );
  wsA = await asUser(
    db,
    admin,
    async () =>
      (await db.query<{ create_workspace: string }>(`select public.create_workspace('Alpha Co')`))
        .rows[0].create_workspace,
  );
  wsB = await asUser(
    db,
    adminB,
    async () =>
      (await db.query<{ create_workspace: string }>(`select public.create_workspace('Bravo Co')`))
        .rows[0].create_workspace,
  );

  for (const [uid, role] of [
    [marketing, 'marketing'],
    [agent, 'agent'],
    [otherAgent, 'agent'],
    [analyst, 'analyst'],
  ] as const) {
    await asUser(db, admin, () =>
      db.query(`select public.manage_member($1, $2, $3)`, [
        wsA,
        `${uid === marketing ? 'mkt' : uid === agent ? 'agent' : uid === otherAgent ? 'agent2' : 'analyst'}@x.test`,
        role,
      ]),
    );
  }

  const ins = async (ws: string, ext: string) =>
    (
      await db.query<{ id: string }>(
        `insert into public.connected_accounts(workspace_id, platform, external_id, display_name) values ($1,'facebook',$2,'Page') returning id`,
        [ws, ext],
      )
    ).rows[0].id;

  accA = await ins(wsA, 'page-a');
  accB = await ins(wsB, 'page-b');
  await db.query(
    `insert into public.channel_credentials(account_id, workspace_id, token_secret_id) values ($1,$2,gen_random_uuid())`,
    [accA, wsA],
  );
  const msg = async (acc: string, thread: string) =>
    asService(db, async () => {
      await db.query(
        `select public.ingest_message($1,'dm',$2,'c1','Cust',null,$3,'inbound','hello',null,now())`,
        [acc, thread, 'm-' + thread],
      );

      return (
        await db.query<{ id: string }>(
          `select id from public.conversations where account_id=$1 and external_thread_id=$2`,
          [acc, thread],
        )
      ).rows[0].id;
    });

  convOpen = await msg(accA, 'open-thread');
  convAssigned = await msg(accA, 'assigned-thread');
  await msg(accB, 'b-thread');
  await asUser(db, admin, () =>
    db.query(`select public.update_conversation($1, null, $2, true)`, [convAssigned, otherAgent]),
  );
});

const count = (sql: string, params: unknown[] = []) =>
  db
    .query<{ n: string }>(`select count(*)::text n from (${sql}) q`, params)
    .then((r) => Number(r.rows[0].n));

describe('tenant isolation', () => {
  it('members only see their own workspace data', async () => {
    await asUser(db, admin, async () => {
      expect(await count(`select id from public.conversations`)).toBe(2);
      expect(await count(`select id from public.conversations where workspace_id = '${wsB}'`)).toBe(
        0,
      );
      expect(await count(`select id from public.workspaces`)).toBe(1);
    });
  });
  it('non-members see nothing', async () => {
    await asUser(db, outsider, async () => {
      expect(await count(`select id from public.conversations`)).toBe(0);
      expect(await count(`select id from public.messages`)).toBe(0);
      expect(await count(`select id from public.connected_accounts`)).toBe(0);
    });
  });
});

describe('secret isolation', () => {
  it('channel_credentials is unreadable by authenticated users, even admins', async () => {
    await asUser(db, admin, async () => {
      await expect(db.query(`select * from public.channel_credentials`)).rejects.toThrow(
        /permission denied/i,
      );
    });
  });
  it('anon cannot read anything sensitive', async () => {
    await db.exec('set role anon');

    try {
      await expect(db.query(`select * from public.channel_credentials`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`select * from public.oauth_states`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`select * from public.conversations`)).rejects.toThrow(
        /permission denied/i,
      );
    } finally {
      await db.exec('reset role');
    }
  });
  it('server-only tables and vault RPCs are denied to clients', async () => {
    await asUser(db, admin, async () => {
      await expect(db.query(`select * from public.oauth_states`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`select * from public.send_operations`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`select * from public.pending_asset_selections`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`select public.read_secret(gen_random_uuid())`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`select public.store_secret('x','y')`)).rejects.toThrow(
        /permission denied/i,
      );
    });
  });
  it('clients cannot write directly to any table', async () => {
    await asUser(db, admin, async () => {
      await expect(
        db.query(`insert into public.workspaces(name, owner_id) values ('Hax', '${admin}')`),
      ).rejects.toThrow(/permission denied/i);
      await expect(db.query(`update public.conversations set status='resolved'`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(db.query(`delete from public.messages`)).rejects.toThrow(/permission denied/i);
    });
  });
  it('every public table has RLS enabled', async () => {
    const r = await db.query<{
      relname: string;
    }>(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);

    expect(r.rows).toEqual([]);
  });
});

describe('role-based conversation access', () => {
  it("agents see unassigned + their own, never someone else's", async () => {
    await asUser(db, agent, async () => {
      const ids = (await db.query<{ id: string }>(`select id from public.conversations`)).rows.map(
        (r) => r.id,
      );

      expect(ids).toEqual([convOpen]);
    });
    await asUser(db, otherAgent, async () =>
      expect(await count(`select id from public.conversations`)).toBe(2),
    );
  });
  it('messages follow conversation visibility', async () => {
    await asUser(db, agent, async () =>
      expect(await count(`select id from public.messages`)).toBe(1),
    );
  });
  it('analysts read everything but cannot modify', async () => {
    await asUser(db, analyst, async () => {
      expect(await count(`select id from public.conversations`)).toBe(2);
      await expect(
        db.query(`select public.update_conversation($1, 'resolved')`, [convOpen]),
      ).rejects.toThrow(/access denied/i);
    });
  });
  it("only managers can assign; agents cannot self-assign others' threads", async () => {
    await asUser(db, agent, async () => {
      await expect(
        db.query(`select public.update_conversation($1, null, $2, true)`, [convOpen, agent]),
      ).rejects.toThrow(/Manager access/i);
    });
    await asUser(db, marketing, async () => {
      await db.query(`select public.update_conversation($1, null, $2, true)`, [convOpen, agent]);
    });
  });
  it('webhook log is admin-only', async () => {
    await db.query(
      `insert into public.webhook_events(workspace_id, dedupe_key, object, payload) values ($1,'k1','page','{}')`,
      [wsA],
    );
    await asUser(db, admin, async () =>
      expect(await count(`select id from public.webhook_events`)).toBe(1),
    );
    await asUser(db, marketing, async () =>
      expect(await count(`select id from public.webhook_events`)).toBe(0),
    );
  });
  it('only admins manage members; the owner is protected', async () => {
    await asUser(db, marketing, async () => {
      await expect(
        db.query(`select public.manage_member($1,'out@x.test','agent')`, [wsA]),
      ).rejects.toThrow(/Administrator/i);
    });
    await asUser(db, admin, async () => {
      await expect(
        db.query(`select public.manage_member($1,'admin@x.test','agent')`, [wsA]),
      ).rejects.toThrow(/owner/i);
    });
  });
});

describe('idempotency', () => {
  it('duplicate provider messages never create a second row (unique account_id, external_message_id)', async () => {
    const ingest = () =>
      asService(
        db,
        async () =>
          (
            await db.query<{ ingest_message: boolean }>(
              `select public.ingest_message($1,'dm','dup-thread','c9','Dup',null,'mid-dup','inbound','hi',null,now())`,
              [accA],
            )
          ).rows[0].ingest_message,
      );

    expect(await ingest()).toBe(true);
    expect(await ingest()).toBe(false);
    expect(await ingest()).toBe(false);
    expect(await count(`select 1 from public.messages where external_message_id='mid-dup'`)).toBe(
      1,
    );
    const c = await db.query<{ unread_count: number }>(
      `select unread_count from public.conversations where external_thread_id='dup-thread'`,
    );

    expect(c.rows[0].unread_count).toBe(1); // retries do not inflate counters
  });
  it('claim_send: same operation_id returns the stored row; a second active send is blocked', async () => {
    const op1 = '11111111-1111-4111-8111-111111111111',
      op2 = '22222222-2222-4222-8222-222222222222';
    const claim = (op: string) =>
      asService(
        db,
        async () =>
          (
            await db.query<{ claim_send: any }>(`select public.claim_send($1,$2,$3,'hello')`, [
              op,
              convOpen,
              admin,
            ])
          ).rows[0].claim_send,
      );

    expect((await claim(op1)).created).toBe(true);
    expect((await claim(op1)).created).toBe(false); // retried request: no second send
    expect((await claim(op2)).blocked).toBe(true); // lock held while op1 is pending
    await asService(db, () =>
      db.query(`select public.finish_send($1,'uncertain',null,'timeout')`, [op1]),
    );
    expect((await claim(op2)).blocked).toBe(true); // uncertain also blocks auto-resend
    const flagged = await db.query<{ has_uncertain_send: boolean }>(
      `select has_uncertain_send from public.conversations where id=$1`,
      [convOpen],
    );

    expect(flagged.rows[0].has_uncertain_send).toBe(true);
    await asUser(db, admin, () =>
      db.query(`select public.resolve_uncertain_send($1, false)`, [convOpen]),
    );
    expect((await claim(op2)).created).toBe(true); // unblocked after admin reconciliation
  });
  it('a crashed (stale pending) send is demoted to uncertain, and the demotion is NOT rolled back', async () => {
    const stale = '33333333-3333-4333-8333-333333333333',
      next = '44444444-4444-4444-8444-444444444444';
    const claim = (op: string, conv: string) =>
      asService(
        db,
        async () =>
          (
            await db.query<{ claim_send: any }>(`select public.claim_send($1,$2,$3,'hello')`, [
              op,
              conv,
              admin,
            ])
          ).rows[0].claim_send,
      );

    expect((await claim(stale, convAssigned)).created).toBe(true);
    await db.query(
      `update public.send_operations set created_at = now() - interval '5 minutes' where operation_id = $1`,
      [stale],
    );
    expect((await claim(next, convAssigned)).blocked).toBe(true);
    const st = await db.query<{ status: string }>(
      `select status from public.send_operations where operation_id=$1`,
      [stale],
    );

    expect(st.rows[0].status).toBe('uncertain'); // persisted, so an admin can now resolve it
    const flag = await db.query<{ has_uncertain_send: boolean }>(
      `select has_uncertain_send from public.conversations where id=$1`,
      [convAssigned],
    );

    expect(flag.rows[0].has_uncertain_send).toBe(true);
  });
  it('OAuth state is single-use and expires', async () => {
    await db.query(
      `insert into public.oauth_states(id, workspace_id, user_id, platform, expires_at) values ('h1',$1,$2,'facebook', now()+interval '10 min'), ('h2',$1,$2,'facebook', now()-interval '1 min')`,
      [wsA, admin],
    );
    const consume = (h: string) =>
      asService(
        db,
        async () =>
          (await db.query<{ id: string | null }>(`select (public.consume_oauth_state($1)).id`, [h]))
            .rows[0].id,
      );

    expect(await consume('h1')).toBe('h1');
    expect(await consume('h1')).toBeNull(); // replay rejected
    expect(await consume('h2')).toBeNull(); // expired rejected
  });
});
