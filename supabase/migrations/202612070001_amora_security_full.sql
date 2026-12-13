-- Migrasi Lengkap Keamanan, E2EE, Chain of Custody, SDG 16, dan UU PDP — Amora AI
-- Penegakan keamanan dilakukan di SERVER (RLS, Trigger, SECURITY DEFINER), bukan hanya frontend.

create extension if not exists pgcrypto;

-- 1. PROFILES: tambah peran 'admin', kunci kolom role dari perubahan klien, paksa 'korban' saat daftar publik
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Pengguna',
  role text not null default 'korban',
  created_at timestamptz not null default now()
);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('korban', 'pendamping', 'penyidik', 'admin'));

alter table public.profiles enable row level security;

drop policy if exists "own profile" on public.profiles;
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_update_own_name" on public.profiles;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

create policy "profiles_update_own_name" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- Trigger: tolak perubahan kolom role oleh klien (hanya boleh lewat fungsi SECURITY DEFINER internal)
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(current_setting('amora.bypass_role_guard', true), '') <> 'on' then
      raise exception 'Perubahan peran (role) langsung oleh klien dilarang. Gunakan kode undangan resmi.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role_change on public.profiles;
create trigger trg_guard_profile_role_change
  before update on public.profiles
  for each row execute procedure public.guard_profile_role_change();

-- Pendaftaran publik SELALU memaksa role = 'korban' (abaikan raw_user_meta_data->>'role')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_name text;
begin
  user_name := coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1), 'Pelapor');
  insert into public.profiles (id, name, role)
  values (new.id, user_name, 'korban')
  on conflict (id) do update set name = excluded.name;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Helper internal cek peran user saat ini
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'korban');
$$;

-- 2. INSTITUTION INVITES (kode undangan sekali pakai untuk pendamping / penyidik)
create table if not exists public.institution_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  role text not null check (role in ('pendamping', 'penyidik')),
  institution_name text not null,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.institution_invites enable row level security;

drop policy if exists "admin_manage_invites" on public.institution_invites;
create policy "admin_manage_invites" on public.institution_invites
  for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Fungsi SECURITY DEFINER: tukar kode undangan sekali pakai
create or replace function public.redeem_invite(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.institution_invites%rowtype;
begin
  if v_uid is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select * into v_inv
  from public.institution_invites
  where code = trim(p_code)
  for update;

  if not found then
    raise exception 'Kode undangan tidak ditemukan.';
  end if;
  if v_inv.revoked_at is not null then
    raise exception 'Kode undangan telah dicabut.';
  end if;
  if v_inv.used_at is not null then
    raise exception 'Kode undangan sudah pernah digunakan.';
  end if;
  if v_inv.expires_at < now() then
    raise exception 'Kode undangan telah kedaluwarsa.';
  end if;

  update public.institution_invites
  set used_at = now(), used_by = v_uid
  where id = v_inv.id;

  perform set_config('amora.bypass_role_guard', 'on', true);
  update public.profiles set role = v_inv.role where id = v_uid;
  perform set_config('amora.bypass_role_guard', 'off', true);

  return jsonb_build_object(
    'ok', true,
    'role', v_inv.role,
    'institution_name', v_inv.institution_name
  );
end;
$$;

-- 3. USER KEYS (registri kunci publik ECDSA P-256 + sidik jari + rotasi)
create table if not exists public.user_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fingerprint text not null unique,
  public_jwk jsonb not null,
  alg text not null default 'ES256',
  status text not null default 'active' check (status in ('active', 'rotated', 'revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table public.user_keys enable row level security;

drop policy if exists "user_keys_public_read" on public.user_keys;
create policy "user_keys_public_read" on public.user_keys
  for select using (true);

drop policy if exists "user_keys_owner_insert" on public.user_keys;
create policy "user_keys_owner_insert" on public.user_keys
  for insert with check (auth.uid() = user_id);

drop policy if exists "user_keys_owner_update" on public.user_keys;
create policy "user_keys_owner_update" on public.user_keys
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. EVIDENCE & TAKEDOWN CASES (kolom tambahan SLA & signer_fingerprint)
create table if not exists public.evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  size bigint,
  mime text,
  sha256 text not null,
  captured_at timestamptz not null,
  signature text,
  signer_fingerprint text,
  manifest jsonb,
  ots text,
  created_at timestamptz default now()
);

alter table public.evidence add column if not exists signer_fingerprint text;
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
  status text not null default 'disusun' check (status in ('disusun', 'dilapor', 'ditanggapi', 'selesai', 'dieskalasi')),
  sla_due_at timestamptz,
  ticket_ref text default '',
  escalation_url text default '',
  created_at timestamptz default now()
);

alter table public.takedown_cases add column if not exists status text not null default 'disusun';
alter table public.takedown_cases add column if not exists sla_due_at timestamptz;
alter table public.takedown_cases add column if not exists ticket_ref text default '';
alter table public.takedown_cases add column if not exists escalation_url text default '';
alter table public.takedown_cases enable row level security;

drop policy if exists "own takedown rows" on public.takedown_cases;
create policy "own takedown rows" on public.takedown_cases for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. CASE PACKAGES (E2EE: server HANYA menyimpan ciphertext + iv, TIDAK PERNAH kunci)
create table if not exists public.case_packages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title_hint text not null default 'Paket Terenkripsi E2EE',
  recipient_role text not null check (recipient_role in ('pendamping', 'penyidik', 'all')),
  ciphertext_b64 text not null,
  iv_b64 text not null,
  alg text not null default 'AES-256-GCM',
  expires_at timestamptz not null,
  max_opens integer not null default 5 check (max_opens >= 1),
  open_count integer not null default 0 check (open_count >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.case_packages enable row level security;

drop policy if exists "case_packages_owner_all" on public.case_packages;
create policy "case_packages_owner_all" on public.case_packages
  for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Pendamping/Penyidik membuka paket lewat fungsi SECURITY DEFINER agar batas buka/kedaluwarsa/cabut ditegakkan atomik di server
create or replace function public.open_case_package(p_package_id uuid)
returns public.case_packages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_user_role();
  v_pkg public.case_packages%rowtype;
begin
  if v_uid is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select * into v_pkg
  from public.case_packages
  where id = p_package_id
  for update;

  if not found then
    raise exception 'Paket kasus tidak ditemukan.';
  end if;

  if v_pkg.owner_id <> v_uid
     and v_role <> 'admin'
     and not (
       (v_pkg.recipient_role = 'all' and v_role in ('pendamping', 'penyidik'))
       or v_role = v_pkg.recipient_role
     ) then
    raise exception 'Peran Anda tidak berwenang membuka paket ini.';
  end if;
  if v_pkg.revoked_at is not null then
    raise exception 'Akses paket telah dicabut oleh korban.';
  end if;
  if v_pkg.expires_at < now() then
    raise exception 'Paket kasus sudah kedaluwarsa.';
  end if;
  if v_pkg.open_count >= v_pkg.max_opens then
    raise exception 'Batas maksimal pembukaan paket telah tercapai.';
  end if;

  update public.case_packages
  set open_count = open_count + 1
  where id = v_pkg.id
  returning * into v_pkg;

  return v_pkg;
end;
$$;

-- 6. CASE ACCESS REQUESTS (permintaan akses lanjutan; hanya korban pemilik paket yang bisa menyetujui)
create table if not exists public.case_access_requests (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.case_packages(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  requester_role text not null check (requester_role in ('pendamping', 'penyidik')),
  reason text not null,
  requested_extra_opens integer not null default 3 check (requested_extra_opens between 1 and 20),
  requested_extra_hours integer not null default 72 check (requested_extra_hours between 1 and 720),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.case_access_requests enable row level security;

drop policy if exists "access_req_insert_recipient" on public.case_access_requests;
create policy "access_req_insert_recipient" on public.case_access_requests
  for insert
  with check (auth.uid() = requester_id and public.current_user_role() in ('pendamping', 'penyidik'));

drop policy if exists "access_req_select_involved" on public.case_access_requests;
create policy "access_req_select_involved" on public.case_access_requests
  for select
  using (
    auth.uid() = requester_id
    or exists (
      select 1 from public.case_packages p
      where p.id = package_id and p.owner_id = auth.uid()
    )
  );

create or replace function public.decide_access_request(p_request_id uuid, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.case_access_requests%rowtype;
  v_pkg public.case_packages%rowtype;
begin
  if v_uid is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select * into v_req from public.case_access_requests where id = p_request_id for update;
  if not found then
    raise exception 'Permintaan akses tidak ditemukan.';
  end if;

  select * into v_pkg from public.case_packages where id = v_req.package_id for update;
  if v_pkg.owner_id <> v_uid then
    raise exception 'Hanya korban pemilik paket yang dapat menyetujui atau menolak permintaan akses.';
  end if;

  update public.case_access_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      decided_at = now()
  where id = v_req.id;

  if p_approve then
    update public.case_packages
    set revoked_at = null,
        max_opens = max_opens + v_req.requested_extra_opens,
        expires_at = greatest(now(), expires_at) + make_interval(hours => v_req.requested_extra_hours)
    where id = v_pkg.id;
  end if;

  return jsonb_build_object('ok', true, 'approved', p_approve);
end;
$$;

-- 7. CHAIN OF CUSTODY (append-only hash chain; INSERT hanya via SECURITY DEFINER; UPDATE/DELETE ditolak)
create table if not exists public.custody_log (
  id uuid primary key default gen_random_uuid(),
  seq integer not null,
  case_ref text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text not null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  prev_hash text not null,
  entry_hash text not null,
  created_at timestamptz not null default now(),
  unique (case_ref, seq)
);

alter table public.custody_log enable row level security;

drop policy if exists "custody_select_actor" on public.custody_log;
create policy "custody_select_actor" on public.custody_log
  for select using (auth.uid() = actor_id or public.current_user_role() in ('pendamping', 'penyidik', 'admin'));

-- Tolak UPDATE dan DELETE secara absolut di level database (append-only)
create or replace function public.block_custody_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'custody_log bersifat append-only: UPDATE dan DELETE dilarang.';
end;
$$;

drop trigger if exists trg_block_custody_mutation on public.custody_log;
create trigger trg_block_custody_mutation
  before update or delete on public.custody_log
  for each row execute procedure public.block_custody_mutation();

create or replace function public.append_custody_log(
  p_case_ref text,
  p_action text,
  p_metadata jsonb default '{}'::jsonb
)
returns public.custody_log
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_user_role();
  v_last public.custody_log%rowtype;
  v_seq integer;
  v_prev text;
  v_now timestamptz := now();
  v_hash text;
  v_inserted public.custody_log%rowtype;
begin
  if v_uid is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select * into v_last
  from public.custody_log
  where case_ref = p_case_ref
  order by seq desc
  limit 1;

  v_seq := coalesce(v_last.seq, 0) + 1;
  v_prev := coalesce(v_last.entry_hash, repeat('0', 64));
  v_hash := encode(
    digest(
      v_prev || '|' || p_case_ref || '|' || p_action || '|' || v_role || '|' || to_char(v_now at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') || '|' || coalesce(p_metadata::text, '{}'),
      'sha256'
    ),
    'hex'
  );

  insert into public.custody_log (seq, case_ref, actor_id, actor_role, action, metadata, prev_hash, entry_hash, created_at)
  values (v_seq, p_case_ref, v_uid, v_role, p_action, coalesce(p_metadata, '{}'::jsonb), v_prev, v_hash, v_now)
  returning * into v_inserted;

  return v_inserted;
end;
$$;

create or replace function public.verify_custody_chain(p_case_ref text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec record;
  v_expected_prev text := repeat('0', 64);
  v_count integer := 0;
begin
  for v_rec in
    select * from public.custody_log where case_ref = p_case_ref order by seq asc
  loop
    v_count := v_count + 1;
    if v_rec.prev_hash <> v_expected_prev then
      return jsonb_build_object('valid', false, 'count', v_count, 'brokenAtSeq', v_rec.seq);
    end if;
    v_expected_prev := v_rec.entry_hash;
  end loop;
  return jsonb_build_object('valid', true, 'count', v_count, 'brokenAtSeq', null);
end;
$$;

-- 8. LEGAL CORPUS (Asisten Hukum Bersumber Resmi)
create table if not exists public.legal_corpus (
  id uuid primary key default gen_random_uuid(),
  law_code text not null,
  law_name text not null,
  article_ref text not null,
  title text default '',
  article_text text not null,
  summary text default '',
  keywords text[] not null default '{}',
  official_url text not null check (official_url like 'https://%'),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (law_code, article_ref)
);

alter table public.legal_corpus enable row level security;

drop policy if exists "legal_corpus_public_read" on public.legal_corpus;
create policy "legal_corpus_public_read" on public.legal_corpus
  for select using (true);

drop policy if exists "legal_corpus_admin_write" on public.legal_corpus;
create policy "legal_corpus_admin_write" on public.legal_corpus
  for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- 9. CONSENT LOG (UU PDP)
create table if not exists public.consent_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null,
  granted boolean not null,
  policy_version text not null default 'UU-PDP-2026.1',
  created_at timestamptz not null default now()
);

alter table public.consent_log enable row level security;

drop policy if exists "consent_own" on public.consent_log;
create policy "consent_own" on public.consent_log
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 10. TRANSPARENCY OPT-IN (hanya agregat publik dengan k >= 5; baris mentah tidak pernah bisa dibaca)
create table if not exists public.transparency_optin (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  incident_type text not null,
  status text not null,
  response_hours integer,
  reported_month text not null,
  created_at timestamptz not null default now()
);

alter table public.transparency_optin enable row level security;

drop policy if exists "transparency_insert_only" on public.transparency_optin;
create policy "transparency_insert_only" on public.transparency_optin
  for insert with check (true);

create or replace function public.get_transparency_aggregates()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer;
  v_platforms jsonb;
  v_statuses jsonb;
  v_suppressed integer;
begin
  select count(*) into v_total from public.transparency_optin;
  if v_total < 5 then
    return jsonb_build_object(
      'minGroupSize', 5,
      'totalOptIn', 0,
      'totalHidden', true,
      'totalVisible', 0,
      'suppressedGroups', 1,
      'platforms', '[]'::jsonb,
      'statuses', '[]'::jsonb
    );
  end if;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_platforms
  from (
    select platform, count(*)::int as case_count, round(avg(response_hours))::int as avg_response_hours
    from public.transparency_optin
    group by platform
    having count(*) >= 5
    order by count(*) desc
  ) t;

  select coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb) into v_statuses
  from (
    select status, count(*)::int as case_count
    from public.transparency_optin
    group by status
    having count(*) >= 5
    order by count(*) desc
  ) s;

  select count(*)::int into v_suppressed
  from (
    select platform from public.transparency_optin group by platform having count(*) < 5
  ) sup;

  return jsonb_build_object(
    'minGroupSize', 5,
    'totalOptIn', v_total,
    'totalHidden', false,
    'totalVisible', v_total,
    'suppressedGroups', v_suppressed,
    'platforms', v_platforms,
    'statuses', v_statuses
  );
end;
$$;

-- 11. HAK PENGHAPUSAN UU PDP (hapus seluruh data milik user)
create or replace function public.delete_my_account_and_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  delete from public.case_access_requests where requester_id = v_uid;
  delete from public.case_packages where owner_id = v_uid;
  delete from public.evidence where user_id = v_uid;
  delete from public.takedown_cases where user_id = v_uid;
  delete from public.user_keys where user_id = v_uid;
  delete from public.consent_log where user_id = v_uid;
  delete from public.profiles where id = v_uid;

  return jsonb_build_object('deleted', true);
end;
$$;
