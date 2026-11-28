-- Bucket público de lectura (la vista previa y el ZIP necesitan CORS), subida anónima acotada.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Solo INSERT para anon y únicamente en la raíz con nombre <uuid>.<jpg|png|webp>.
-- Sin políticas de select/update/delete: no se puede listar, sobrescribir ni borrar desde el cliente.
create policy "anon can upload photos"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'photos'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
  );
