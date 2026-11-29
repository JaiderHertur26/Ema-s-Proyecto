-- Preserve all existing allowed categories and accept recorded audio.
begin;
alter table public.memories
  drop constraint memories_category_check,
  add constraint memories_category_check check (
    category is null
    or category in ('story','legacy','special_moment','gratitude','photo','other')
    or (category = 'audio' and type = 'audio')
  );
commit;
