alter table public.order_submission_sessions
  add column cleanup_started_at timestamptz,
  add column cleanup_done_at timestamptz,
  add column cleanup_lease uuid,
  add column cleanup_lease_until timestamptz;

-- Una sesión que ya entró en limpieza no puede reactivarse mientras se borran sus objetos.
create or replace function public.start_order_submission(p_request_key uuid, p_secret_hash text, p_hourly_limit integer)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
begin
  if p_request_key is null or p_secret_hash is null or p_secret_hash !~ '^[0-9a-f]{64}$'
     or p_hourly_limit is null or p_hourly_limit not between 1 and 10000 then
    raise exception 'invalid submission parameters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(794630018);
  select * into v_session from public.order_submission_sessions where request_key = p_request_key for update;
  if found then
    if v_session.secret_hash <> p_secret_hash then return jsonb_build_object('status', 'conflict'); end if;
    if v_session.order_id is not null then
      return jsonb_build_object('status', 'completed', 'orderId', v_session.order_id);
    end if;
    if v_session.cleanup_started_at is not null then return jsonb_build_object('status', 'expired'); end if;
    update public.order_submission_sessions set expires_at = now() + interval '2 hours'
      where request_key = p_request_key returning * into v_session;
    return jsonb_build_object('status', 'active', 'expiresAt', v_session.expires_at);
  end if;
  if (select count(*) from public.order_submission_sessions where created_at > now() - interval '1 hour') >= p_hourly_limit then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  insert into public.order_submission_sessions (request_key, secret_hash, expires_at)
  values (p_request_key, p_secret_hash, now() + interval '2 hours') returning * into v_session;
  return jsonb_build_object('status', 'active', 'expiresAt', v_session.expires_at);
end;
$$;

create function public.claim_order_photo_cleanup()
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
  v_lease uuid := gen_random_uuid();
  v_paths jsonb;
begin
  select s.* into v_session from public.order_submission_sessions s
    left join public.orders o on o.id = s.order_id
    where s.cleanup_done_at is null
      and (s.cleanup_lease_until is null or s.cleanup_lease_until < now())
      and ((s.order_id is null and s.expires_at < now() - interval '10 minutes')
        or (s.order_id is not null and o.created_at <= now() - interval '20 days'))
    order by s.created_at
    for update of s skip locked limit 1;
  if not found then return jsonb_build_object('status', 'empty'); end if;
  update public.order_submission_sessions
    set cleanup_started_at = coalesce(cleanup_started_at, now()), cleanup_lease = v_lease,
        cleanup_lease_until = now() + interval '5 minutes'
    where request_key = v_session.request_key;
  select coalesce(jsonb_agg(object_name), '[]'::jsonb) into v_paths
    from public.order_submission_photos where request_key = v_session.request_key;
  return jsonb_build_object('status', 'claimed', 'requestKey', v_session.request_key,
    'lease', v_lease, 'paths', v_paths);
end;
$$;

create function public.finish_order_photo_cleanup(p_request_key uuid, p_lease uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
begin
  select * into v_session from public.order_submission_sessions where request_key = p_request_key for update;
  if not found or p_lease is null or v_session.cleanup_lease is distinct from p_lease or v_session.cleanup_done_at is not null then
    return jsonb_build_object('status', 'conflict');
  end if;
  delete from public.order_submission_photos where request_key = p_request_key;
  update public.order_submission_sessions set cleanup_done_at = now(), cleanup_lease = null, cleanup_lease_until = null
    where request_key = p_request_key;
  return jsonb_build_object('status', 'finished');
end;
$$;

revoke all on function public.claim_order_photo_cleanup() from public, anon, authenticated;
revoke all on function public.finish_order_photo_cleanup(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_order_photo_cleanup() to service_role;
grant execute on function public.finish_order_photo_cleanup(uuid, uuid) to service_role;
