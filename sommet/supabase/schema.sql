-- Schéma SQL Supabase pour la plateforme Sommet
-- À exécuter dans l'éditeur SQL de votre projet Supabase

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  full_name text,
  mastery_score integer default 0,
  solved_count integer default 0,
  quiz_correct integer default 0,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Les utilisateurs lisent leur propre profil"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Les utilisateurs mettent à jour leur propre profil"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Insertion profil à l'inscription"
  on public.profiles for insert
  with check (auth.uid() = id);

create table if not exists public.problems (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  input_json jsonb not null,
  status text not null,
  optimal_z text,
  share_token uuid default gen_random_uuid() unique,
  is_shared boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.problems enable row level security;

create policy "Lecture de ses propres problèmes"
  on public.problems for select
  using (auth.uid() = user_id or is_shared = true);

create policy "Insertion de ses propres problèmes"
  on public.problems for insert
  with check (auth.uid() = user_id);

create policy "Modification de ses propres problèmes"
  on public.problems for update
  using (auth.uid() = user_id);

create policy "Suppression de ses propres problèmes"
  on public.problems for delete
  using (auth.uid() = user_id);
