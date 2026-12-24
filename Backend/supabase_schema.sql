-- PhysicsEngine-v2 Supabase Schema (run once in Supabase Dashboard -> SQL Editor)
-- Creates per-user cloud scene storage with strict Row-Level Security (RLS).

create table if not exists public.physics_scenes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  lesson text not null check (lesson in ('freefall', 'kinematics', 'forces', 'friction', 'workEnergy')),
  state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists physics_scenes_user_updated_idx
  on public.physics_scenes (user_id, updated_at desc);

alter table public.physics_scenes enable row level security;

revoke all on table public.physics_scenes from anon;
grant select, insert, update, delete on table public.physics_scenes to authenticated;

create policy "Users can view own scenes"
  on public.physics_scenes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own scenes"
  on public.physics_scenes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own scenes"
  on public.physics_scenes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own scenes"
  on public.physics_scenes for delete
  to authenticated
  using ((select auth.uid()) = user_id);
