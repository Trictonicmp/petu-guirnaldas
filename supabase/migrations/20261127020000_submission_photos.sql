-- Un bucket separado evita ampliar la política de subida anónima ya existente.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('order-photos', 'order-photos', true, 15728640, array['image/jpeg', 'image/png', 'image/webp']);

alter table public.order_submission_sessions add column photo_attempts integer not null default 0;

create table public.order_submission_photos (
  request_key uuid not null references public.order_submission_sessions(request_key),
  photo_id uuid not null,
  object_name text not null unique,
  mime_type text not null,
  content_hash text,
  byte_size integer,
  ready boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (request_key, photo_id)
);
alter table public.order_submission_photos enable row level security;
revoke all on public.order_submission_photos from public, anon, authenticated;

create function public.authorize_order_photo(
  p_request_key uuid, p_secret_hash text, p_photo_id uuid, p_mime_type text, p_attempt_limit integer
) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
  v_photo public.order_submission_photos%rowtype;
  v_extension text;
begin
  if p_request_key is null or p_secret_hash is null or p_secret_hash !~ '^[0-9a-f]{64}$'
     or p_photo_id is null or p_attempt_limit is null or p_attempt_limit not between 10 and 500 then
    raise exception 'invalid photo parameters' using errcode = '22023';
  end if;
  v_extension := case p_mime_type when 'image/jpeg' then 'jpg' when 'image/png' then 'png'
    when 'image/webp' then 'webp' else null end;
  if v_extension is null then raise exception 'invalid photo type' using errcode = '22023'; end if;

  select * into v_session from public.order_submission_sessions where request_key = p_request_key for update;
  if not found or v_session.secret_hash is distinct from p_secret_hash or v_session.expires_at <= now()
     or v_session.order_id is not null then
    return jsonb_build_object('status', 'unauthorized');
  end if;
  if v_session.photo_attempts >= p_attempt_limit then return jsonb_build_object('status', 'rate_limited'); end if;
  update public.order_submission_sessions set photo_attempts = photo_attempts + 1 where request_key = p_request_key;
  select * into v_photo from public.order_submission_photos where request_key = p_request_key and photo_id = p_photo_id;
  if found then
    if v_photo.mime_type <> p_mime_type then return jsonb_build_object('status', 'conflict'); end if;
  else
    if (select count(*) from public.order_submission_photos where request_key = p_request_key) >= 10 then
      return jsonb_build_object('status', 'photo_limit');
    end if;
    insert into public.order_submission_photos (request_key, photo_id, object_name, mime_type)
    values (p_request_key, p_photo_id, gen_random_uuid()::text || '.' || v_extension, p_mime_type)
    returning * into v_photo;
  end if;
  return jsonb_build_object('status', 'authorized', 'objectName', v_photo.object_name);
end;
$$;

create function public.claim_order_photo(
  p_request_key uuid, p_secret_hash text, p_photo_id uuid, p_content_hash text, p_byte_size integer
) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
  v_photo public.order_submission_photos%rowtype;
begin
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' or p_byte_size is null
     or p_byte_size not between 1 and 15728640 then
    raise exception 'invalid photo content' using errcode = '22023';
  end if;
  select * into v_session from public.order_submission_sessions where request_key = p_request_key for update;
  if not found or v_session.secret_hash is distinct from p_secret_hash or v_session.expires_at <= now()
     or v_session.order_id is not null then return jsonb_build_object('status', 'unauthorized'); end if;
  select * into v_photo from public.order_submission_photos
    where request_key = p_request_key and photo_id = p_photo_id for update;
  if not found then return jsonb_build_object('status', 'unauthorized'); end if;
  if v_photo.content_hash is not null and
     (v_photo.content_hash <> p_content_hash or v_photo.byte_size <> p_byte_size) then
    return jsonb_build_object('status', 'conflict');
  end if;
  if v_photo.ready then return jsonb_build_object('status', 'ready'); end if;
  update public.order_submission_photos set content_hash = p_content_hash, byte_size = p_byte_size
    where request_key = p_request_key and photo_id = p_photo_id;
  return jsonb_build_object('status', 'upload');
end;
$$;

create function public.finish_order_photo(
  p_request_key uuid, p_secret_hash text, p_photo_id uuid, p_content_hash text
) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
begin
  select * into v_session from public.order_submission_sessions where request_key = p_request_key for update;
  if not found or v_session.secret_hash is distinct from p_secret_hash or v_session.expires_at <= now()
     or v_session.order_id is not null then return jsonb_build_object('status', 'unauthorized'); end if;
  update public.order_submission_photos set ready = true where request_key = p_request_key
    and photo_id = p_photo_id and content_hash = p_content_hash;
  if not found then return jsonb_build_object('status', 'conflict'); end if;
  return jsonb_build_object('status', 'ready');
end;
$$;

create function public.get_order_submission(p_request_key uuid, p_secret_hash text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
  v_photos jsonb;
begin
  select * into v_session from public.order_submission_sessions where request_key = p_request_key;
  if not found or v_session.secret_hash is distinct from p_secret_hash
     or (v_session.order_id is null and v_session.expires_at <= now()) then
    return jsonb_build_object('status', 'unauthorized');
  end if;
  select coalesce(jsonb_object_agg(photo_id::text, object_name), '{}'::jsonb) into v_photos
    from public.order_submission_photos where request_key = p_request_key and ready;
  return jsonb_build_object('status', case when v_session.order_id is null then 'active' else 'completed' end,
    'photos', v_photos);
end;
$$;

create function public.finish_order_submission(
  p_request_key uuid, p_secret_hash text, p_collection_slug text, p_purchase_number text, p_items jsonb
) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_session public.order_submission_sessions%rowtype;
  v_order_id text;
begin
  select * into v_session from public.order_submission_sessions where request_key = p_request_key for update;
  if not found or v_session.secret_hash is distinct from p_secret_hash
     or (v_session.order_id is null and v_session.expires_at <= now()) then
    return jsonb_build_object('status', 'unauthorized');
  end if;
  v_order_id := public.save_validated_order(p_request_key, p_collection_slug, p_purchase_number, p_items);
  if v_session.order_id is not null and v_session.order_id <> v_order_id then
    raise exception 'submission order conflict' using errcode = '23505';
  end if;
  update public.order_submission_sessions set order_id = v_order_id where request_key = p_request_key;
  return jsonb_build_object('status', 'completed', 'orderId', v_order_id);
end;
$$;

revoke all on function public.authorize_order_photo(uuid, text, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.claim_order_photo(uuid, text, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.finish_order_photo(uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.get_order_submission(uuid, text) from public, anon, authenticated;
revoke all on function public.finish_order_submission(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.authorize_order_photo(uuid, text, uuid, text, integer) to service_role;
grant execute on function public.claim_order_photo(uuid, text, uuid, text, integer) to service_role;
grant execute on function public.finish_order_photo(uuid, text, uuid, text) to service_role;
grant execute on function public.get_order_submission(uuid, text) to service_role;
grant execute on function public.finish_order_submission(uuid, text, text, text, jsonb) to service_role;
