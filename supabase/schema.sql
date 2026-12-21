-- PROJECT ECLIPSE — Supabase Postgres Schema & Row Level Security
-- Applied to project: plkjtvkrutnivlhtvbre

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 24),
  class_id text not null check (class_id in ('barbarian', 'wizard', 'demonHunter')),
  level integer not null default 1 check (level between 1 and 10),
  xp integer not null default 0 check (xp >= 0 and xp <= 3200),
  selected_dungeon text not null default 'gloamSanctum' check (selected_dungeon in ('gloamSanctum', 'cinderVault')),
  profile jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists characters_user_id_idx
  on public.characters (user_id, updated_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_characters_updated_at on public.characters;
create trigger trg_characters_updated_at
before update on public.characters
for each row execute function public.set_updated_at();

revoke all on table public.characters from anon;
grant select, insert, update, delete on table public.characters to authenticated;

alter table public.characters enable row level security;

drop policy if exists "Users read own characters" on public.characters;
create policy "Users read own characters"
  on public.characters for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users create own characters" on public.characters;
create policy "Users create own characters"
  on public.characters for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own characters" on public.characters;
create policy "Users update own characters"
  on public.characters for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own characters" on public.characters;
create policy "Users delete own characters"
  on public.characters for delete
  to authenticated
  using ((select auth.uid()) = user_id);
