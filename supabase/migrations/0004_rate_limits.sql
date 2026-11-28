-- Fixed-window rate limiter used by Edge Functions.
-- One row per (key, window). The counter is incremented atomically with INSERT ... ON CONFLICT,
-- so concurrent requests can never both slip under the limit.

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

-- Server-only, like every other secret/ops table: RLS on, no policies, no client grants.
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- Records one hit for `p_key` and reports whether the caller is still within `p_limit` per window.
-- Returns {allowed, remaining, retry_after, limit}; retry_after is in whole seconds.
create function public.check_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_window_start timestamptz;
  v_hits int;
  v_retry_after int;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit configuration';
  end if;

  v_window_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits as r (key, window_start, hits)
    values (p_key, v_window_start, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  -- Opportunistic cleanup (about 1% of calls) so the table never grows without bound.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  v_retry_after := greatest(
    1,
    ceil(extract(epoch from (v_window_start + make_interval(secs => p_window_seconds) - now())))::int
  );

  return jsonb_build_object(
    'allowed', v_hits <= p_limit,
    'remaining', greatest(0, p_limit - v_hits),
    'retry_after', v_retry_after,
    'limit', p_limit
  );
end $$;

revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
