-- Preparación para el flujo protegido; no modifica los permisos anteriores.
alter table public.orders
  add column collection_slug text,
  add column purchase_number text,
  add column request_key uuid;

create unique index orders_request_key_unique
  on public.orders (request_key) where request_key is not null;

-- Solo una función de servidor con service_role debe llamar esta operación.
-- El servidor debe validar la plantilla, opciones y propiedad de las fotos.
create function public.save_validated_order(
  p_request_key uuid,
  p_collection_slug text,
  p_purchase_number text,
  p_items jsonb
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id text;
  v_existing public.orders%rowtype;
begin
  if p_request_key is null
    or p_collection_slug is null or p_collection_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or length(p_collection_slug) > 80
    or p_purchase_number is null or length(btrim(p_purchase_number)) not between 1 and 100
    or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'invalid order parameters' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) <> 10 or octet_length(p_items::text) > 100000 then
    raise exception 'invalid order size' using errcode = '22023';
  end if;

  v_id := replace(gen_random_uuid()::text, '-', '');
  insert into public.orders (id, items, collection_slug, purchase_number, request_key)
  values (v_id, p_items, p_collection_slug, btrim(p_purchase_number), p_request_key)
  on conflict (request_key) where request_key is not null do nothing
  returning id into v_id;

  if v_id is not null then
    return v_id;
  end if;

  select * into strict v_existing from public.orders where request_key = p_request_key;
  if v_existing.items is distinct from p_items
    or v_existing.collection_slug is distinct from p_collection_slug
    or v_existing.purchase_number is distinct from btrim(p_purchase_number) then
    raise exception 'request key already used for a different order' using errcode = '23505';
  end if;
  return v_existing.id;
end;
$$;

revoke all on function public.save_validated_order(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_validated_order(uuid, text, text, jsonb) to service_role;
