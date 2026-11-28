alter table public.order_submission_sessions
  add column photo_reminded_at timestamptz,
  add column photo_reminder_lease uuid,
  add column photo_reminder_lease_until timestamptz;

create function public.claim_order_photo_reminders()
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_lease uuid := gen_random_uuid();
  v_orders jsonb;
begin
  with candidates as (
    select s.request_key
    from public.order_submission_sessions s
    join public.orders o on o.id = s.order_id
    where s.photo_reminded_at is null
      and s.cleanup_done_at is null
      and (s.photo_reminder_lease_until is null or s.photo_reminder_lease_until < now())
      and o.created_at <= now() - interval '20 days'
      and exists (
        select 1 from public.order_submission_photos p
        join storage.objects obj on obj.bucket_id = 'order-photos' and obj.name = p.object_name
        where p.request_key = s.request_key and p.ready
      )
    order by o.created_at, s.request_key
    for update of s skip locked
    limit 100
  ), claimed as (
    update public.order_submission_sessions s
    set photo_reminder_lease = v_lease, photo_reminder_lease_until = now() + interval '30 minutes'
    from candidates c where s.request_key = c.request_key
    returning s.request_key, s.order_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'requestKey', c.request_key, 'purchaseNumber', o.purchase_number, 'createdAt', o.created_at
  ) order by o.created_at, c.request_key), '[]'::jsonb)
  into v_orders from claimed c join public.orders o on o.id = c.order_id;
  if jsonb_array_length(v_orders) = 0 then return jsonb_build_object('status', 'empty'); end if;
  return jsonb_build_object('status', 'claimed', 'lease', v_lease, 'orders', v_orders);
end;
$$;

create function public.finish_order_photo_reminders(p_lease uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_count integer;
begin
  if p_lease is null then raise exception 'invalid reminder lease' using errcode = '22023'; end if;
  update public.order_submission_sessions
  set photo_reminded_at = now(), photo_reminder_lease = null, photo_reminder_lease_until = null
  where photo_reminder_lease = p_lease and photo_reminded_at is null;
  get diagnostics v_count = row_count;
  if v_count = 0 then return jsonb_build_object('status', 'conflict'); end if;
  return jsonb_build_object('status', 'finished', 'count', v_count);
end;
$$;

revoke all on function public.claim_order_photo_reminders() from public, anon, authenticated;
revoke all on function public.finish_order_photo_reminders(uuid) from public, anon, authenticated;
grant execute on function public.claim_order_photo_reminders() to service_role;
grant execute on function public.finish_order_photo_reminders(uuid) to service_role;
