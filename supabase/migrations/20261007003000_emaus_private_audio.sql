-- EMAÚS · Audios privados: ampliación no destructiva del bucket existente.
-- Conserva RLS por auth.uid() del esquema 20261006_002.
begin;
update storage.buckets
set file_size_limit = 31457280,
    allowed_mime_types = array[
      'image/jpeg','image/png','image/webp','image/heic','image/heif',
      'audio/mp4','audio/m4a','audio/aac'
    ]
where id = 'emaus-private';
commit;
