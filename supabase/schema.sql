-- Skema Database Amora (Supabase PostgreSQL + Row Level Security)
-- Hanya METADATA bukti & pelacak pelaporan yang disimpan; berkas asli tidak pernah diunggah.

create table if not exists public.evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  size bigint,
  mime text,
  sha256 text not null,
  captured_at timestamptz not null,
  signature text,
  manifest jsonb,
  ots text,
  created_at timestamptz default now()
);

alter table public.evidence enable row level security;

drop policy if exists "own rows" on public.evidence;
create policy "own rows" on public.evidence for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.takedown_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null,
  incident_type text not null,
  plan jsonb not null,
  checked_steps jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);

alter table public.takedown_cases enable row level security;

drop policy if exists "own takedown rows" on public.takedown_cases;
create policy "own takedown rows" on public.takedown_cases for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
