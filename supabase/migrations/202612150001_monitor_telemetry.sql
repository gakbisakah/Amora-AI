-- ============================================================================
-- Tabel Khusus Halaman /monitor — Amora AI
-- Menggunakan relasi ke tabel `public.profiles` yang sudah ada (profile_id)
-- agar data profil pengguna lama tidak diduplikasi, sementara data telemetri
-- baru (sesi, scroll, fitur, perangkat, lokasi, log aktivitas) disimpan di
-- tabel khusus monitor_sessions & monitor_events secara realtime.
-- ============================================================================

create table if not exists public.monitor_sessions (
  session_id text primary key,
  visitor_id text not null,
  status text not null default 'online',
  -- Relasi langsung ke tabel profiles yang sudah ada (null untuk pengunjung anonim / mode tamu lokal)
  profile_id uuid references public.profiles(id) on delete set null,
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

alter table public.monitor_sessions
  add column if not exists profile_id uuid references public.profiles(id) on delete set null;

create index if not exists idx_monitor_sessions_last_seen
  on public.monitor_sessions (last_seen_at desc);

create index if not exists idx_monitor_sessions_profile_id
  on public.monitor_sessions (profile_id);

create index if not exists idx_monitor_sessions_account_type
  on public.monitor_sessions (account_type);

create table if not exists public.monitor_events (
  id text primary key,
  session_id text not null references public.monitor_sessions(session_id) on delete cascade,
  visitor_id text not null,
  profile_id uuid references public.profiles(id) on delete set null,
  event_type text not null, -- 'page_view' | 'login' | 'login_failed' | 'logout' | 'register' | 'scroll' | 'feature_use' | 'session_end'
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

alter table public.monitor_events
  add column if not exists profile_id uuid references public.profiles(id) on delete set null;

create index if not exists idx_monitor_events_created_at
  on public.monitor_events (created_at desc);

create index if not exists idx_monitor_events_session_id
  on public.monitor_events (session_id);

create index if not exists idx_monitor_events_profile_id
  on public.monitor_events (profile_id);

create index if not exists idx_monitor_events_event_type
  on public.monitor_events (event_type);

-- Aktifkan RLS ketat: klien publik tidak boleh SELECT langsung (hanya via /api/monitor dengan kode 0606)
alter table public.monitor_sessions enable row level security;
alter table public.monitor_events enable row level security;

-- Aktifkan Realtime publication (postgres_changes)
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

-- ============================================================================
-- SECURITY DEFINER RPC untuk /monitor agar bekerja di Vercel tanpa perlu
-- SUPABASE_SERVICE_ROLE_KEY di server, sambil tetap menjaga RLS ketat
-- dan memverifikasi kode akses 0606 langsung di dalam PostgreSQL.
-- ============================================================================

create or replace function public.monitor_ingest(
  p_session jsonb default null,
  p_event jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sid text;
  v_prev public.monitor_sessions%rowtype;
  v_has_prev boolean := false;
  v_features jsonb;
  v_pages jsonb;
  v_profile_id uuid;
  v_evt_profile_id uuid;
  v_is_logout boolean := coalesce(p_event->>'event_type', '') = 'logout';
begin
  if p_session is not null and coalesce(p_session->>'session_id', '') <> '' then
    v_sid := left(p_session->>'session_id', 80);

    select * into v_prev from public.monitor_sessions where session_id = v_sid;
    v_has_prev := found;

    begin
      v_profile_id := nullif(p_session->>'profile_id', '')::uuid;
    exception when others then
      v_profile_id := null;
    end;

    if v_profile_id is not null then
      if not exists (select 1 from public.profiles where id = v_profile_id) then
        v_profile_id := null;
      end if;
    end if;

    select coalesce(jsonb_agg(distinct val), '[]'::jsonb) into v_features
    from (
      select jsonb_array_elements_text(coalesce(v_prev.features_used, '[]'::jsonb)) as val
      where v_has_prev
      union
      select jsonb_array_elements_text(coalesce(p_session->'features_used', '[]'::jsonb)) as val
    ) t;

    select coalesce(jsonb_agg(distinct val), '[]'::jsonb) into v_pages
    from (
      select jsonb_array_elements_text(coalesce(v_prev.pages_visited, '[]'::jsonb)) as val
      where v_has_prev
      union
      select jsonb_array_elements_text(coalesce(p_session->'pages_visited', '[]'::jsonb)) as val
    ) t;

    insert into public.monitor_sessions (
      session_id, visitor_id, status, profile_id, user_id, user_email, user_name, user_role,
      account_type, login_method, current_path, current_feature, entry_path, referrer,
      max_scroll_percent, scroll_count, pageview_count, event_count, features_used, pages_visited,
      device, location, ip_address, started_at, last_seen_at, ended_at
    ) values (
      v_sid,
      left(coalesce(nullif(p_session->>'visitor_id', ''), v_sid), 80),
      left(coalesce(nullif(p_session->>'status', ''), 'online'), 20),
      case when not v_is_logout and v_profile_id is null and v_has_prev then v_prev.profile_id else v_profile_id end,
      case when not v_is_logout and nullif(p_session->>'user_id', '') is null and v_has_prev then v_prev.user_id else left(nullif(p_session->>'user_id', ''), 120) end,
      case when not v_is_logout and nullif(p_session->>'user_email', '') is null and v_has_prev then v_prev.user_email else left(nullif(p_session->>'user_email', ''), 160) end,
      case when not v_is_logout and nullif(p_session->>'user_name', '') is null and v_has_prev then v_prev.user_name else left(nullif(p_session->>'user_name', ''), 120) end,
      case when not v_is_logout and nullif(p_session->>'user_role', '') is null and v_has_prev then v_prev.user_role else left(nullif(p_session->>'user_role', ''), 40) end,
      case when not v_is_logout and coalesce(p_session->>'account_type', 'visitor') = 'visitor' and v_has_prev and v_prev.account_type <> 'visitor' then v_prev.account_type else left(coalesce(nullif(p_session->>'account_type', ''), 'visitor'), 30) end,
      case when not v_is_logout and nullif(p_session->>'login_method', '') is null and v_has_prev then v_prev.login_method else left(nullif(p_session->>'login_method', ''), 60) end,
      left(coalesce(nullif(p_session->>'current_path', ''), '/'), 200),
      left(coalesce(nullif(p_session->>'current_feature', ''), 'Landing Page'), 100),
      left(coalesce(nullif(p_session->>'entry_path', ''), '/'), 200),
      left(nullif(p_session->>'referrer', ''), 300),
      greatest(coalesce(v_prev.max_scroll_percent, 0), least(100, greatest(0, coalesce((p_session->>'max_scroll_percent')::int, 0)))),
      greatest(coalesce(v_prev.scroll_count, 0), greatest(0, coalesce((p_session->>'scroll_count')::int, 0))),
      greatest(coalesce(v_prev.pageview_count, 1), greatest(1, coalesce((p_session->>'pageview_count')::int, 1))),
      greatest(coalesce(v_prev.event_count, 1), greatest(1, coalesce((p_session->>'event_count')::int, 1))),
      v_features,
      v_pages,
      coalesce(p_session->'device', '{}'::jsonb),
      coalesce(p_session->'location', '{}'::jsonb),
      left(nullif(p_session->>'ip_address', ''), 80),
      coalesce(v_prev.started_at, (nullif(p_session->>'started_at', ''))::timestamptz, now()),
      coalesce((nullif(p_session->>'last_seen_at', ''))::timestamptz, now()),
      (nullif(p_session->>'ended_at', ''))::timestamptz
    )
    on conflict (session_id) do update set
      status = excluded.status,
      profile_id = excluded.profile_id,
      user_id = excluded.user_id,
      user_email = excluded.user_email,
      user_name = excluded.user_name,
      user_role = excluded.user_role,
      account_type = excluded.account_type,
      login_method = excluded.login_method,
      current_path = excluded.current_path,
      current_feature = excluded.current_feature,
      max_scroll_percent = excluded.max_scroll_percent,
      scroll_count = excluded.scroll_count,
      pageview_count = excluded.pageview_count,
      event_count = excluded.event_count,
      features_used = excluded.features_used,
      pages_visited = excluded.pages_visited,
      device = excluded.device,
      location = excluded.location,
      ip_address = coalesce(excluded.ip_address, public.monitor_sessions.ip_address),
      last_seen_at = excluded.last_seen_at,
      ended_at = excluded.ended_at;
  end if;

  if p_event is not null and coalesce(p_event->>'event_type', '') <> '' then
    v_sid := left(coalesce(nullif(p_event->>'session_id', ''), v_sid, 'unknown'), 80);

    begin
      v_evt_profile_id := nullif(p_event->>'profile_id', '')::uuid;
    exception when others then
      v_evt_profile_id := null;
    end;

    if v_evt_profile_id is not null then
      if not exists (select 1 from public.profiles where id = v_evt_profile_id) then
        v_evt_profile_id := null;
      end if;
    end if;

    insert into public.monitor_events (
      id, session_id, visitor_id, profile_id, event_type, path, feature_name, label,
      scroll_percent, user_email, user_name, user_role, account_type,
      device_name, device_type, os, browser, location_label, ip_address, metadata, created_at
    ) values (
      left(coalesce(nullif(p_event->>'id', ''), 'evt-' || gen_random_uuid()::text), 80),
      v_sid,
      left(coalesce(nullif(p_event->>'visitor_id', ''), v_sid), 80),
      coalesce(v_evt_profile_id, v_profile_id),
      left(p_event->>'event_type', 40),
      left(coalesce(nullif(p_event->>'path', ''), '/'), 200),
      left(nullif(p_event->>'feature_name', ''), 120),
      left(nullif(p_event->>'label', ''), 240),
      case when p_event ? 'scroll_percent' and p_event->>'scroll_percent' is not null
           then least(100, greatest(0, (p_event->>'scroll_percent')::int))
           else null end,
      left(nullif(p_event->>'user_email', ''), 160),
      left(nullif(p_event->>'user_name', ''), 120),
      left(nullif(p_event->>'user_role', ''), 40),
      left(coalesce(nullif(p_event->>'account_type', ''), 'visitor'), 30),
      left(nullif(p_event->>'device_name', ''), 140),
      left(nullif(p_event->>'device_type', ''), 40),
      left(nullif(p_event->>'os', ''), 80),
      left(nullif(p_event->>'browser', ''), 80),
      left(nullif(p_event->>'location_label', ''), 180),
      left(nullif(p_event->>'ip_address', ''), 80),
      coalesce(p_event->'metadata', '{}'::jsonb),
      coalesce((nullif(p_event->>'created_at', ''))::timestamptz, now())
    )
    on conflict (id) do nothing;
  end if;

  return jsonb_build_object('ok', true, 'stored', 'database');
end;
$$;

create or replace function public.monitor_snapshot(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sessions jsonb;
  v_events jsonb;
  v_profiles jsonb;
begin
  if trim(coalesce(p_code, '')) <> '0606' then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_obj), '[]'::jsonb) into v_sessions
  from (
    select to_jsonb(s) || jsonb_build_object(
      'profile',
      case when p.id is not null then jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role, 'created_at', p.created_at) else null end
    ) as row_obj
    from public.monitor_sessions s
    left join public.profiles p on p.id = s.profile_id
    order by s.last_seen_at desc
    limit 250
  ) q;

  select coalesce(jsonb_agg(row_obj), '[]'::jsonb) into v_events
  from (
    select to_jsonb(e) || jsonb_build_object(
      'profile',
      case when p.id is not null then jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role) else null end
    ) as row_obj
    from public.monitor_events e
    left join public.profiles p on p.id = e.profile_id
    order by e.created_at desc
    limit 500
  ) q;

  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role, 'created_at', p.created_at)), '[]'::jsonb)
  into v_profiles
  from (
    select id, name, role, created_at
    from public.profiles
    order by created_at desc
    limit 100
  ) p;

  return jsonb_build_object(
    'ok', true,
    'dbReady', true,
    'source', 'database',
    'sessions', v_sessions,
    'events', v_events,
    'profiles', v_profiles,
    'serverTime', now()
  );
end;
$$;

create or replace function public.monitor_delete(
  p_code text,
  p_session_id text default null,
  p_event_id text default null,
  p_scope text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scope text := lower(trim(coalesce(p_scope, '')));
begin
  if trim(coalesce(p_code, '')) <> '0606' then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  if nullif(trim(coalesce(p_event_id, '')), '') is not null then
    delete from public.monitor_events where id = trim(p_event_id);
    return jsonb_build_object('ok', true, 'deleted', 'event', 'eventId', trim(p_event_id));
  end if;

  if nullif(trim(coalesce(p_session_id, '')), '') is not null then
    delete from public.monitor_events where session_id = trim(p_session_id);
    delete from public.monitor_sessions where session_id = trim(p_session_id);
    return jsonb_build_object('ok', true, 'deleted', 'session', 'sessionId', trim(p_session_id));
  end if;

  if v_scope = 'logins' then
    delete from public.monitor_events where event_type in ('login', 'login_failed', 'logout', 'register');
    return jsonb_build_object('ok', true, 'deleted', 'logins');
  end if;

  if v_scope in ('events', 'stream') then
    delete from public.monitor_events;
    return jsonb_build_object('ok', true, 'deleted', 'events');
  end if;

  if v_scope = 'analytics' then
    delete from public.monitor_events where event_type in ('page_view', 'feature_use', 'scroll');
    return jsonb_build_object('ok', true, 'deleted', 'analytics');
  end if;

  delete from public.monitor_events;
  delete from public.monitor_sessions;
  return jsonb_build_object('ok', true, 'deleted', 'all', 'cleared', true);
end;
$$;

grant execute on function public.monitor_ingest(jsonb, jsonb) to anon, authenticated;
grant execute on function public.monitor_snapshot(text) to anon, authenticated;
grant execute on function public.monitor_delete(text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
