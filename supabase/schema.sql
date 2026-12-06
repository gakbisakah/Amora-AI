-- Skema Database Amora (Supabase PostgreSQL + Row Level Security + Realtime Publication)
-- Hanya METADATA bukti, profil peran, & pelacak pelaporan yang disimpan; berkas asli tidak pernah diunggah.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Pengguna',
  role text not null default 'korban' check (role in ('korban', 'pendamping', 'penyidik')),
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_role text;
  user_name text;
begin
  user_role := coalesce(new.raw_user_meta_data->>'role', 'korban');
  if user_role not in ('korban', 'pendamping', 'penyidik') then
    user_role := 'korban';
  end if;
  user_name := coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1), 'Pengguna');
  insert into public.profiles (id, name, role)
  values (new.id, user_name, user_role)
  on conflict (id) do update set name = excluded.name, role = excluded.role;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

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

-- Aktifkan 100% Supabase Realtime (postgres_changes) secara idempoten
alter table public.profiles replica identity full;
alter table public.evidence replica identity full;
alter table public.takedown_cases replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'evidence'
  ) then
    alter publication supabase_realtime add table public.evidence;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'takedown_cases'
  ) then
    alter publication supabase_realtime add table public.takedown_cases;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;
