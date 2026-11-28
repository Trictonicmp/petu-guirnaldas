-- No modifica los accesos anteriores. Las operaciones sensibles son solo de servidor.
create table public.order_submission_sessions (
  request_key uuid primary key,
  secret_hash text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  order_id text references public.orders(id)
);

alter table public.order_submission_sessions enable row level security;
revoke all on public.order_submission_sessions from public, anon, authenticated;
create index order_submission_sessions_created_at_idx on public.order_submission_sessions (created_at);

create function public.start_order_submission(p_request_key uuid, p_secret_hash text, p_hourly_limit integer)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_session public.order_submission_sessions%rowtype;
begin
  if p_request_key is null or p_secret_hash is null or p_secret_hash !~ '^[0-9a-f]{64}$'
     or p_hourly_limit is null or p_hourly_limit not between 1 and 10000 then
    raise exception 'invalid submission parameters' using errcode = '22023';
  end if;

  -- Serializa tanto el límite global como los reintentos de una misma solicitud.
  perform pg_advisory_xact_lock(794630018);
  select * into v_session from public.order_submission_sessions where request_key = p_request_key;
  if found then
    if v_session.secret_hash <> p_secret_hash then
      return jsonb_build_object('status', 'conflict');
    end if;
    if v_session.order_id is not null then
      return jsonb_build_object('status', 'completed', 'orderId', v_session.order_id);
    end if;
    update public.order_submission_sessions
      set expires_at = now() + interval '2 hours'
      where request_key = p_request_key
      returning * into v_session;
    return jsonb_build_object('status', 'active', 'expiresAt', v_session.expires_at);
  end if;

  if (select count(*) from public.order_submission_sessions where created_at > now() - interval '1 hour') >= p_hourly_limit then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  insert into public.order_submission_sessions (request_key, secret_hash, expires_at)
  values (p_request_key, p_secret_hash, now() + interval '2 hours')
  returning * into v_session;
  return jsonb_build_object('status', 'active', 'expiresAt', v_session.expires_at);
end;
$$;

revoke all on function public.start_order_submission(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.start_order_submission(uuid, text, integer) to service_role;
