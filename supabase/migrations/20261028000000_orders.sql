-- Pedidos de guirnaldas: sin acceso directo para anon; solo create_order / get_order.

create table public.orders (
  id text primary key,
  items jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
-- Sin políticas: ni anon ni authenticated pueden leer, insertar, editar o borrar directamente.

create or replace function public.create_order(p_items jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix constant text := 'https://cydkuapuretodkxrfxjz.supabase.co/storage/v1/object/public/photos/';
  v_item jsonb;
  v_override jsonb;
  v_id text;
  v_filled int := 0;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 10 then
    raise exception 'items must be an array of 1 to 10 slots';
  end if;
  if octet_length(p_items::text) > 100000 then
    raise exception 'order too large';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    continue when jsonb_typeof(v_item) = 'null';
    if jsonb_typeof(v_item) <> 'object'
       or jsonb_typeof(v_item->'templateId') <> 'string'
       or jsonb_typeof(v_item->'version') <> 'number'
       or jsonb_typeof(v_item->'overrides') <> 'object' then
      raise exception 'invalid item';
    end if;
    v_filled := v_filled + 1;

    for v_override in select value from jsonb_each(v_item->'overrides') loop
      if v_override->>'kind' = 'photo' and coalesce(v_override->>'url', '') not like v_prefix || '%' then
        raise exception 'photo url must belong to the photos bucket';
      end if;
    end loop;
  end loop;

  if v_filled = 0 then
    raise exception 'order has no configured items';
  end if;

  v_id := substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
  insert into public.orders (id, items) values (v_id, p_items);
  return v_id;
end;
$$;

create or replace function public.get_order(p_id text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select items from public.orders where id = p_id;
$$;

revoke all on function public.create_order(jsonb) from public;
revoke all on function public.get_order(text) from public;
grant execute on function public.create_order(jsonb) to anon, authenticated;
grant execute on function public.get_order(text) to anon, authenticated;
