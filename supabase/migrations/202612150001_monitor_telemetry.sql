-- Real-time Visitor & Activity Telemetry untuk halaman khusus /monitor — Amora AI
-- Akses baca/hapus dikontrol oleh endpoint /api/monitor (dengan kode akses 0606 + Service Role).

create table if not exists public.monitor_sessions (
  session_id text primary key,
  visitor_id text not null,
  status text not null default 'online',
  user_id text,
  user_email text,
  user_name text,
  user_role text,
  account_type text not null default 'visitor', -- 'demo' | 'registered' | 'guest' | 'visitor'
  login_method text,
  current_path text not null default '/',
  current_feature text not null default 'Landing Page',
  entry_path text not null default '/',
  referrer text,
  max_scroll_percent integer not null default 0,
  scroll_count integer not null default 0,
  pageview_count integer not null default 1,
  event_count integer not null default 1,
  features_used jsonb not null default '[]'::jsonb,
  pages_visited jsonb not null default '[]'::jsonb,
  device jsonb not null default '{}'::jsonb,
  location jsonb not null default '{}'::jsonb,
  ip_address text,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists idx_monitor_sessions_last_seen
  on public.monitor_sessions (last_seen_at desc);

create index if not exists idx_monitor_sessions_account_type
  on public.monitor_sessions (account_type);

create table if not exists public.monitor_events (
  id text primary key,
  session_id text not null,
  visitor_id text not null,
  event_type text not null, -- 'page_view' | 'login' | 'login_failed' | 'logout' | 'register' | 'scroll' | 'feature_use' | 'click' | 'heartbeat' | 'session_end'
  path text,
  feature_name text,
  label text,
  scroll_percent integer,
  user_email text,
  user_name text,
  user_role text,
  account_type text not null default 'visitor',
  device_name text,
  device_type text,
  os text,
  browser text,
  location_label text,
  ip_address text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_monitor_events_created_at
  on public.monitor_events (created_at desc);

create index if not exists idx_monitor_events_session_id
  on public.monitor_events (session_id);

create index if not exists idx_monitor_events_event_type
  on public.monitor_events (event_type);

-- Aktifkan RLS ketat: klien publik tidak boleh SELECT langsung (hanya via /api/monitor dengan kode 0606)
alter table public.monitor_sessions enable row level security;
alter table public.monitor_events enable row level security;

-- Aktifkan Realtime publication
alter table public.monitor_sessions replica identity full;
alter table public.monitor_events replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'monitor_sessions'
  ) then
    alter publication supabase_realtime add table public.monitor_sessions;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'monitor_events'
  ) then
    alter publication supabase_realtime add table public.monitor_events;
  end if;
end $$;
