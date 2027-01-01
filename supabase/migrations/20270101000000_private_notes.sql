-- Private notes. Each note is visible to its owner and to no other user;
-- there is deliberately no sharing and no admin/community access.

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  person text not null default '' check (char_length(person) <= 200),
  body text not null default '' check (char_length(body) <= 100000),
  preview text not null generated always as (left(body, 200)) stored,
  search_text text not null
    generated always as (title || E'\n' || person || E'\n' || body) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notes_user_id_updated_at_idx on public.notes (user_id, updated_at desc);

create trigger set_notes_updated_at before update on public.notes
for each row execute function public.set_updated_at();

alter table public.notes enable row level security;

-- Supabase grants everything on new tables by default; start from nothing.
revoke all on public.notes from public, anon, authenticated;
grant select, delete on public.notes to authenticated;
-- Column-level, so owner and timestamps can't be set by the client.
grant insert (title, person, body) on public.notes to authenticated;
grant update (title, person, body) on public.notes to authenticated;

create policy "owners only" on public.notes for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
