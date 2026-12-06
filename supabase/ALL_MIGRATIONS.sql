-- ============================================================================
-- NBN Match Making — ALL MIGRATIONS IN ONE FILE (001 → 021)
--
-- HOW TO USE
--   1. Open Supabase Dashboard → SQL Editor.
--   2. Paste this entire file and click Run once.
--
-- This file is IDEMPOTENT: it can be run on a fresh database or on a database
-- that already has some/all of the earlier migrations applied. It creates
-- missing objects and upgrades old ones without deleting data.
--
-- GOING FORWARD: every new SQL change will be appended to this same file so
-- you never have to run migrations one by one.
--
-- NOTE: the old 007 "3b" block that rewrote existing event codes was left out
-- on purpose so already-shared event codes are never changed by re-running.
-- ============================================================================

begin;

-- ============================================================================
-- SECTION 1 — Extensions
-- ============================================================================
create extension if not exists pgcrypto;

-- ============================================================================
-- SECTION 2 — Tables
-- ============================================================================

-- 2.1 admins
create table if not exists public.admins (
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  name text,
  created_at timestamptz not null default now(),
  primary key (user_id)
);

-- 2.2 events
create table if not exists public.events (
  id uuid not null default gen_random_uuid() primary key,
  event_code text not null unique,
  serial int not null,
  date date not null,
  status text not null default 'open'
    check (status in ('open','closed','finished')),
  price numeric not null default 0,
  discount_price numeric not null default 0,
  max_participants int not null default 0,
  age_range text,
  area text,
  religion text,
  shift text,
  extra_guardian_charge numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- columns added by later migrations (008, 013, 021)
alter table public.events
  add column if not exists links_open_at timestamptz,
  add column if not exists links_close_at timestamptz,
  add column if not exists max_requests_per_person int not null default 8,
  add column if not exists friend_requests_enabled boolean not null default true,
  add column if not exists overseas_fee numeric not null default 0,
  add column if not exists additional_member_fee numeric not null default 0;

-- 2.3 registrations
create table if not exists public.registrations (
  id uuid not null default gen_random_uuid() primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  gender text not null check (gender in ('man','woman','other')),
  private_fields text[] not null default '{}',
  photo_path text,
  id_card_path text,
  payment_method text,
  transaction_id text,
  sender_number text,
  guardian_name text,
  guardian_phone text,
  guardian_age int,
  guardian_relation text,
  guardian_charge numeric not null default 0,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  candidate_code text,
  admin_note text,
  deleted_at timestamptz,
  deleted_reason text,
  deleted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  form_data jsonb not null default '{}'::jsonb
);

-- columns added by later migrations (005, 008)
alter table public.registrations
  add column if not exists father_phone text,
  add column if not exists mother_phone text,
  add column if not exists accompanying_nid_path text,
  add column if not exists phone text;

-- 2.4 audit_log (001 + 004 columns reconciled)
create table if not exists public.audit_log (
  id uuid not null default gen_random_uuid() primary key,
  admin_id uuid references public.admins(user_id) on delete cascade,
  action text not null,
  registration_id uuid references public.registrations(id) on delete set null,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.audit_log add column if not exists reg_id uuid
  references public.registrations(id) on delete cascade;
alter table public.audit_log add column if not exists admin_user_id uuid
  references auth.users(id);
alter table public.audit_log alter column admin_id drop not null;

-- 2.5 candidate links
create table if not exists public.access_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  registration_id uuid not null references public.registrations(id) on delete restrict,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_used_at timestamptz,
  failed_attempts int not null default 0,
  locked_at timestamptz
);

create table if not exists public.access_sessions (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.access_links(id) on delete cascade,
  session_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- NOTE: status check is added separately below so old databases that still
-- have the stale 'sent','withdrawn' constraint get upgraded.
create table if not exists public.interest_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  from_registration_id uuid not null references public.registrations(id) on delete restrict,
  to_registration_id uuid not null references public.registrations(id) on delete restrict,
  status text not null default 'sent',
  created_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  accepted_at timestamptz,
  constraint interest_requests_not_self check (from_registration_id <> to_registration_id),
  constraint interest_requests_unique_pair unique (event_id, from_registration_id, to_registration_id)
);
alter table public.interest_requests add column if not exists accepted_at timestamptz;

create table if not exists public.public_profile_fields (
  field_key text primary key,
  sort_order int not null default 0
);

-- ============================================================================
-- SECTION 3 — Constraints, indexes, sequences
-- ============================================================================

-- 3.1 event constraints
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'events_links_window_check'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events add constraint events_links_window_check
      check (links_open_at is null or links_close_at is null or links_close_at > links_open_at);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'events_max_requests_check'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events add constraint events_max_requests_check
      check (max_requests_per_person between 1 and 50);
  end if;
end $$;

-- 3.2 capacity must be zero or a non-negative even number (012)
do $$
declare
  invalid_events text;
begin
  select string_agg(event_code || ' (' || max_participants || ')', ', ')
  into invalid_events
  from public.events
  where max_participants < 0 or mod(max_participants, 2) <> 0;

  if invalid_events is not null then
    raise exception 'Set these event capacities to zero or a non-negative even number before applying: %', invalid_events;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'events_max_participants_even'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events add constraint events_max_participants_even
      check (max_participants >= 0 and mod(max_participants, 2) = 0);
  end if;
end $$;

-- 3.3 registrations unique constraints / indexes
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'registrations_transaction_id_event_id_key'
      and conrelid = 'public.registrations'::regclass
  ) then
    alter table public.registrations
      add constraint registrations_transaction_id_event_id_key
      unique (event_id, transaction_id);
  end if;
end $$;

create unique index if not exists registrations_candidate_code_event_id_key
on public.registrations (event_id, candidate_code)
where candidate_code is not null;

create index if not exists idx_registrations_event on public.registrations (event_id);
create index if not exists idx_registrations_event_status on public.registrations (event_id, status);
create index if not exists idx_registrations_event_gender on public.registrations (event_id, gender);
create index if not exists idx_registrations_created_at on public.registrations (created_at desc);

-- 3.4 candidate link indexes
create unique index if not exists access_links_one_active_per_registration
  on public.access_links (registration_id) where revoked_at is null;
create index if not exists idx_access_links_event on public.access_links (event_id);
create index if not exists idx_access_sessions_expires on public.access_sessions (expires_at);
create index if not exists idx_interest_requests_from
  on public.interest_requests (event_id, from_registration_id, status);
create index if not exists idx_interest_requests_to
  on public.interest_requests (event_id, to_registration_id, status);

-- 3.5 audit log indexes
create index if not exists idx_audit_log_reg_id on public.audit_log(reg_id);
create index if not exists idx_audit_log_admin on public.audit_log(admin_user_id);
create index if not exists idx_audit_log_action on public.audit_log(action);

-- 3.6 interest_requests status constraint (must allow accepted)
do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and rel.relname = 'interest_requests'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%status%'
      and pg_get_constraintdef(con.oid) not ilike '%accepted%'
  loop
    execute format('alter table public.interest_requests drop constraint %I', c.conname);
  end loop;

  if not exists (
    select 1
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and rel.relname = 'interest_requests'
      and con.conname = 'interest_requests_check'
  ) then
    alter table public.interest_requests
      add constraint interest_requests_check
      check (status in ('sent', 'withdrawn', 'accepted'));
  end if;
end $$;

-- 3.7 event serial sequence
create sequence if not exists public.events_serial_seq;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'events'
      and column_name = 'serial'
  ) then
    perform setval(
      'public.events_serial_seq',
      coalesce((select max(serial) from public.events), 0) + 1,
      false
    );
  end if;
end $$;

-- ============================================================================
-- SECTION 4 — Core functions & triggers
-- ============================================================================

-- 4.1 is_admin()
create or replace function public.is_admin()
returns boolean
language plpgsql
stable
as $$
begin
  return exists (
    select 1 from public.admins where user_id = auth.uid()
  );
end;
$$;

-- 4.2 updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
before update on public.events
for each row
execute function public.set_updated_at();

-- 4.3 event code generator (serial + YY + MM + nth)
create or replace function public.assign_event_code()
returns trigger
language plpgsql
as $$
declare
  v_serial int;
  v_year text;
  v_month text;
  v_nth int;
begin
  if new.serial is null then
    v_serial := nextval('public.events_serial_seq');
    new.serial := v_serial;
  else
    v_serial := new.serial;
  end if;

  if new.event_code is null or new.event_code = '' then
    perform pg_advisory_xact_lock(hashtext('event_code_' || to_char(new.date, 'YYYY-MM')));
    v_year := to_char(new.date, 'YY');
    v_month := to_char(new.date, 'MM');
    select count(*) + 1 into v_nth
    from public.events
    where date_trunc('month', date) = date_trunc('month', new.date);
    new.event_code := v_serial::text || v_year || v_month || v_nth::text;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_assign_event_code on public.events;
create trigger trg_assign_event_code
before insert on public.events
for each row
execute function public.assign_event_code();

-- 4.4 freeze event code/serial after insert
create or replace function public.freeze_event_code()
returns trigger
language plpgsql
as $$
begin
  if new.serial <> old.serial then
    raise exception 'events.serial is immutable once assigned.';
  end if;
  if new.event_code <> old.event_code then
    raise exception 'events.event_code is immutable once assigned.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_freeze_event_code on public.events;
create trigger trg_freeze_event_code
before update on public.events
for each row
execute function public.freeze_event_code();

-- 4.5 registration insert capacity / gender check
create or replace function public.check_registration_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  evt public.events%rowtype;
  total_count bigint;
  gender_count bigint;
begin
  select * into evt
  from public.events
  where id = new.event_id
  for update;

  if not found then
    raise exception 'Event not found.';
  end if;

  if evt.status <> 'open' then
    raise exception 'Registrations are not open for this event.';
  end if;

  if evt.max_participants < 0 or mod(evt.max_participants, 2) <> 0 then
    raise exception 'Event capacity must be zero or a non-negative even number.';
  end if;

  select count(*) into total_count
  from public.registrations
  where event_id = new.event_id
    and deleted_at is null
    and status <> 'rejected';

  if evt.max_participants > 0 and total_count >= evt.max_participants then
    raise exception 'This event has reached its maximum number of participants.';
  end if;

  if evt.max_participants > 0 and new.gender in ('man', 'woman') then
    select count(*) into gender_count
    from public.registrations
    where event_id = new.event_id
      and gender = new.gender
      and deleted_at is null
      and status <> 'rejected';

    if gender_count >= evt.max_participants / 2 then
      if new.gender = 'man' then
        raise exception 'This event has reached its maximum number of male participants.';
      else
        raise exception 'This event has reached its maximum number of female participants.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_check_registration_insert on public.registrations;
create trigger trg_check_registration_insert
before insert on public.registrations
for each row
execute function public.check_registration_insert();

-- 4.6 gender cannot be changed after submission
create or replace function public.prevent_registration_gender_change()
returns trigger
language plpgsql
as $$
begin
  if new.gender is distinct from old.gender then
    raise exception 'Registration gender cannot be changed after submission.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_registration_gender_change on public.registrations;
create trigger trg_prevent_registration_gender_change
before update of gender on public.registrations
for each row
execute function public.prevent_registration_gender_change();

-- 4.7 approve_registration
create or replace function public.approve_registration(p_registration_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event_id uuid;
  v_gender text;
  v_status text;
  v_prefix text;
  v_next int;
  v_code text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  select r.event_id, r.gender, r.status
  into v_event_id, v_gender, v_status
  from public.registrations r
  where r.id = p_registration_id
    and r.deleted_at is null
  for update;

  if not found then
    raise exception 'Registration not found or already deleted.';
  end if;

  if v_status <> 'pending' then
    raise exception 'Only pending registrations can be approved (current status: %).', v_status;
  end if;

  v_prefix := case when v_gender = 'woman' then 'F' else 'M' end;

  perform pg_advisory_xact_lock(hashtext('approve_' || v_event_id::text || '_' || v_prefix));

  select coalesce(max(substring(r.candidate_code from 3)::int), 0) + 1
  into v_next
  from public.registrations r
  where r.event_id = v_event_id
    and r.candidate_code like v_prefix || '-%';

  v_code := v_prefix || '-' || lpad(v_next::text, 3, '0');

  update public.registrations
  set status = 'approved', candidate_code = v_code
  where id = p_registration_id;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'approve', p_registration_id,
    'Approved registration and assigned candidate code ' || v_code);

  return v_code;
end;
$$;

-- 4.8 phone normaliser
create or replace function public.norm_phone(p text)
returns text
language sql
immutable
as $$
  select case when length(d) >= 10 then right(d, 10) end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) s
$$;

-- 4.9 admin count helpers
create or replace function public.event_registration_counts()
returns table (event_id uuid, total bigint, approved bigint)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  return query
  select r.event_id,
         count(*) filter (where r.deleted_at is null and r.status <> 'rejected'),
         count(*) filter (where r.deleted_at is null and r.status = 'approved')
  from public.registrations r
  group by r.event_id;
end;
$$;

create or replace function public.event_registration_gender_counts()
returns table (event_id uuid, men bigint, women bigint)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  return query
  select e.id,
         count(r.id) filter (
           where r.gender = 'man' and r.deleted_at is null and r.status <> 'rejected'
         ),
         count(r.id) filter (
           where r.gender = 'woman' and r.deleted_at is null and r.status <> 'rejected'
         )
  from public.events e
  left join public.registrations r on r.event_id = e.id
  group by e.id;
end;
$$;

-- 4.10 public event getters (both include the two separate fees)
drop function if exists public.get_open_events();

create function public.get_open_events()
returns table (
  id uuid,
  event_code text,
  date date,
  price numeric,
  discount_price numeric,
  max_participants int,
  age_range text,
  area text,
  religion text,
  shift text,
  extra_guardian_charge numeric,
  overseas_fee numeric,
  additional_member_fee numeric,
  friend_requests_enabled boolean,
  men_registered bigint,
  women_registered bigint,
  men_remaining bigint,
  women_remaining bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  return query
  select e.id,
         e.event_code,
         e.date,
         e.price,
         e.discount_price,
         e.max_participants,
         e.age_range,
         e.area,
         e.religion,
         e.shift,
         e.extra_guardian_charge,
         e.overseas_fee,
         e.additional_member_fee,
         e.friend_requests_enabled,
         count(r.id) filter (
           where r.gender = 'man' and r.deleted_at is null and r.status <> 'rejected'
         ) as men_registered,
         count(r.id) filter (
           where r.gender = 'woman' and r.deleted_at is null and r.status <> 'rejected'
         ) as women_registered,
         case when e.max_participants = 0 then null
              else greatest(e.max_participants::bigint / 2 -
                   count(r.id) filter (
                     where r.gender = 'man' and r.deleted_at is null and r.status <> 'rejected'
                   ), 0) end as men_remaining,
         case when e.max_participants = 0 then null
              else greatest(e.max_participants::bigint / 2 -
                   count(r.id) filter (
                     where r.gender = 'woman' and r.deleted_at is null and r.status <> 'rejected'
                   ), 0) end as women_remaining
  from public.events e
  left join public.registrations r on r.event_id = e.id
  where e.status = 'open'
  group by e.id
  order by e.created_at asc;
end;
$$;

drop function if exists public.get_open_event();

create function public.get_open_event()
returns table (
  id uuid,
  event_code text,
  price numeric,
  discount_price numeric,
  max_participants int,
  age_range text,
  area text,
  religion text,
  shift text,
  extra_guardian_charge numeric,
  overseas_fee numeric,
  additional_member_fee numeric,
  men_registered bigint,
  women_registered bigint,
  men_remaining bigint,
  women_remaining bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  evt public.events%rowtype;
  v_men bigint;
  v_women bigint;
begin
  select * into evt
  from public.events
  where status = 'open'
  order by created_at desc
  limit 1;

  if not found then
    return;
  end if;

  select count(*) filter (where gender = 'man'),
         count(*) filter (where gender = 'woman')
  into v_men, v_women
  from public.registrations
  where event_id = evt.id
    and deleted_at is null
    and status <> 'rejected';

  return query
  select evt.id,
         evt.event_code,
         evt.price,
         evt.discount_price,
         evt.max_participants,
         evt.age_range,
         evt.area,
         evt.religion,
         evt.shift,
         evt.extra_guardian_charge,
         evt.overseas_fee,
         evt.additional_member_fee,
         v_men,
         v_women,
         case when evt.max_participants = 0 then null
              else greatest(evt.max_participants::bigint / 2 - v_men, 0) end,
         case when evt.max_participants = 0 then null
              else greatest(evt.max_participants::bigint / 2 - v_women, 0) end;
end;
$$;

-- ============================================================================
-- SECTION 5 — Candidate link / admin link functions
-- ============================================================================

-- 5.1 admin_generate_links (skips candidates without a usable phone)
create or replace function public.admin_generate_links(p_event_id uuid)
returns table (
  out_registration_id uuid,
  out_candidate_code text,
  out_gender text,
  out_token text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  r record;
  v_token text;
  v_count int := 0;
  v_skipped int := 0;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  for r in
    select reg.id, reg.candidate_code, reg.gender, reg.phone
    from public.registrations reg
    where reg.event_id = p_event_id
      and reg.status = 'approved'
      and reg.deleted_at is null
      and not exists (
        select 1 from public.access_links l
        where l.registration_id = reg.id and l.revoked_at is null
      )
    order by reg.candidate_code
  loop
    if public.norm_phone(r.phone) is null then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

    insert into public.access_links (event_id, registration_id, token_hash)
    values (p_event_id, r.id, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));

    out_registration_id := r.id;
    out_candidate_code := r.candidate_code;
    out_gender := r.gender;
    out_token := v_token;
    v_count := v_count + 1;
    return next;
  end loop;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'links_generate', null,
          'Generated ' || v_count || ' links for event ' || p_event_id::text ||
          '; skipped ' || v_skipped || ' without a valid phone');
end;
$$;

-- 5.2 admin_regenerate_link
create or replace function public.admin_regenerate_link(p_registration_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event_id uuid;
  v_phone text;
  v_token text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  select r.event_id, r.phone into v_event_id, v_phone
  from public.registrations r
  where r.id = p_registration_id
    and r.status = 'approved'
    and r.deleted_at is null;

  if not found then
    raise exception 'Approved registration not found.';
  end if;

  if public.norm_phone(v_phone) is null then
    raise exception 'phone_not_on_file';
  end if;

  update public.access_links
  set revoked_at = now()
  where registration_id = p_registration_id and revoked_at is null;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  insert into public.access_links (event_id, registration_id, token_hash)
  values (v_event_id, p_registration_id,
          encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'link_regenerate', p_registration_id, 'Regenerated access link');

  return v_token;
end;
$$;

-- 5.3 admin_revoke_link
create or replace function public.admin_revoke_link(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  update public.access_links
  set revoked_at = now()
  where registration_id = p_registration_id and revoked_at is null;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'link_revoke', p_registration_id, 'Revoked access link');
end;
$$;

-- 5.4 admin_reset_link_lock
create or replace function public.admin_reset_link_lock(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  update public.access_links
  set failed_attempts = 0, locked_at = null
  where registration_id = p_registration_id and revoked_at is null;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'link_unlock', p_registration_id, 'Reset failed-attempt lock');
end;
$$;

-- 5.5 link_session_info
create or replace function public.link_session_info(p_session_hash text)
returns table (
  link_id uuid,
  registration_id uuid,
  event_id uuid,
  gender text,
  candidate_code text,
  max_requests int,
  closes_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  return query
  select l.id, l.registration_id, l.event_id, r.gender, r.candidate_code,
         e.max_requests_per_person, e.links_close_at
  from public.access_sessions s
  join public.access_links l on l.id = s.link_id
  join public.registrations r on r.id = l.registration_id
  join public.events e on e.id = l.event_id
  where s.session_hash = p_session_hash
    and s.expires_at > now()
    and l.revoked_at is null
    and l.locked_at is null
    and r.status = 'approved'
    and r.deleted_at is null
    and (e.links_open_at is null or now() >= e.links_open_at)
    and (e.links_close_at is null or now() < e.links_close_at);

  if not found then
    raise exception 'session_invalid';
  end if;
end;
$$;

-- 5.6 link_open_session
create or replace function public.link_open_session(p_token_hash text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  l public.access_links%rowtype;
  r public.registrations%rowtype;
  e public.events%rowtype;
  v_session text;
  v_used int;
begin
  delete from public.access_sessions where expires_at < now();

  select * into l
  from public.access_links
  where token_hash = p_token_hash
  for update;

  if not found or l.revoked_at is not null then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;

  select * into r from public.registrations where id = l.registration_id;
  if r.status <> 'approved' or r.deleted_at is not null then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;

  select * into e from public.events where id = l.event_id;

  if l.locked_at is not null then
    return jsonb_build_object('ok', false, 'error', 'locked');
  end if;
  if e.links_open_at is not null and now() < e.links_open_at then
    return jsonb_build_object('ok', false, 'error', 'not_open', 'opens_at', e.links_open_at);
  end if;
  if e.links_close_at is not null and now() >= e.links_close_at then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;

  if public.norm_phone(r.phone) is null then
    return jsonb_build_object('ok', false, 'error', 'phone_not_on_file');
  end if;

  if public.norm_phone(p_phone) is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_number');
  end if;

  if public.norm_phone(p_phone) is distinct from public.norm_phone(r.phone) then
    update public.access_links
    set failed_attempts = failed_attempts + 1,
        locked_at = case when failed_attempts + 1 >= 5 then now() else locked_at end
    where id = l.id;
    return jsonb_build_object('ok', false, 'error', 'wrong_phone',
                              'attempts_left', greatest(5 - (l.failed_attempts + 1), 0));
  end if;

  v_session := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  insert into public.access_sessions (link_id, session_hash, expires_at)
  values (l.id,
          encode(sha256(convert_to(v_session, 'UTF8')), 'hex'),
          least(now() + interval '2 hours', case when e.links_close_at is null then now() + interval '2 hours' else e.links_close_at end));

  update public.access_links
  set failed_attempts = 0, last_used_at = now()
  where id = l.id;

  select count(*) into v_used
  from public.interest_requests
  where event_id = e.id and from_registration_id = r.id and status = 'sent';

  return jsonb_build_object(
    'ok', true,
    'session_token', v_session,
    'candidate_code', r.candidate_code,
    'gender', r.gender,
    'opens_at', e.links_open_at,
    'closes_at', e.links_close_at,
    'server_now', now(),
    'max_requests', e.max_requests_per_person,
    'requests_used', v_used
  );
end;
$$;

-- 5.7 link_list_profiles (exposes request_status)
create or replace function public.link_list_profiles(
  p_session_hash text,
  p_limit int default 100,
  p_offset int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  s record;
  v_items jsonb;
  v_used int;
begin
  select * into s from public.link_session_info(p_session_hash);

  select coalesce(jsonb_agg(jsonb_build_object(
           'candidate_code', p.candidate_code,
           'photo_path', p.photo_path,
           'profile', p.profile,
           'requested', exists (
             select 1 from public.interest_requests ir
             where ir.event_id = s.event_id
               and ir.from_registration_id = s.registration_id
               and ir.to_registration_id = p.registration_id
               and ir.status = 'sent'),
           'request_status', (
             select ir.status
             from public.interest_requests ir
             where ir.event_id = s.event_id
               and ir.from_registration_id = s.registration_id
               and ir.to_registration_id = p.registration_id
               and ir.status in ('sent', 'accepted')
             order by ir.created_at desc
             limit 1)
         ) order by p.candidate_code), '[]'::jsonb)
  into v_items
  from (
    select pp.*
    from public.public_profiles pp
    where pp.event_id = s.event_id
      and ((s.gender = 'man' and pp.gender = 'woman')
        or (s.gender = 'woman' and pp.gender = 'man'))
    order by pp.candidate_code
    limit least(greatest(p_limit, 1), 200)
    offset greatest(p_offset, 0)
  ) p;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id and from_registration_id = s.registration_id and status = 'sent';

  return jsonb_build_object(
    'ok', true,
    'items', v_items,
    'requests_used', v_used,
    'max_requests', s.max_requests,
    'closes_at', s.closes_at,
    'server_now', now()
  );
end;
$$;

-- 5.8 link_send_request (max 8 sent, max 4 accepted)
create or replace function public.link_send_request(p_session_hash text, p_target_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  s record;
  t public.registrations%rowtype;
  ex public.interest_requests%rowtype;
  v_used int;
  v_accepted int;
  v_existing boolean;
begin
  select * into s from public.link_session_info(p_session_hash);

  select * into t
  from public.registrations
  where registrations.event_id = s.event_id
    and registrations.candidate_code = upper(trim(p_target_code))
    and registrations.status = 'approved'
    and registrations.deleted_at is null
    and ((s.gender = 'man' and registrations.gender = 'woman')
      or (s.gender = 'woman' and registrations.gender = 'man'));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  perform pg_advisory_xact_lock(hashtext('link_req_' || s.registration_id::text));

  select * into ex
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = s.registration_id
    and to_registration_id = t.id;
  v_existing := found;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = s.registration_id
    and status = 'sent';

  select count(*) into v_accepted
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = s.registration_id
    and status = 'accepted';

  if v_existing and ex.status = 'sent' then
    return jsonb_build_object('ok', false, 'error', 'already_sent',
                              'requests_used', v_used, 'max_requests', 8);
  end if;

  if v_used >= 8 then
    return jsonb_build_object('ok', false, 'error', 'sent_limit_full',
                              'requests_used', v_used, 'max_requests', 8);
  end if;

  if v_accepted >= 4 then
    return jsonb_build_object('ok', false, 'error', 'accepted_limit_full',
                              'accepted_count', v_accepted, 'max_accepted', 4);
  end if;

  if v_existing then
    update public.interest_requests
    set status = 'sent', withdrawn_at = null, created_at = now()
    where id = ex.id;
  else
    insert into public.interest_requests (event_id, from_registration_id, to_registration_id)
    values (s.event_id, s.registration_id, t.id);
  end if;

  return jsonb_build_object('ok', true, 'requests_used', v_used + 1, 'max_requests', 8);
end;
$$;

-- 5.9 link_accept_request (receiver accepts by sender's code)
create or replace function public.link_accept_request(p_session_hash text, p_target_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  s record;
  sender public.registrations%rowtype;
  ex public.interest_requests%rowtype;
  v_accepted int;
  v_used int;
begin
  select * into s from public.link_session_info(p_session_hash);

  select * into sender
  from public.registrations
  where registrations.event_id = s.event_id
    and registrations.candidate_code = upper(trim(p_target_code))
    and registrations.status = 'approved'
    and registrations.deleted_at is null
    and ((s.gender = 'man' and registrations.gender = 'woman')
      or (s.gender = 'woman' and registrations.gender = 'man'));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  perform pg_advisory_xact_lock(hashtext('link_accept_req_' || s.registration_id::text));

  select * into ex
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = sender.id
    and to_registration_id = s.registration_id
    and status = 'sent'
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select count(*) into v_accepted
  from public.interest_requests
  where event_id = s.event_id
    and to_registration_id = s.registration_id
    and status = 'accepted';

  if v_accepted >= 4 then
    return jsonb_build_object('ok', false, 'error', 'accepted_limit_full',
                              'accepted_count', v_accepted, 'max_accepted', 4);
  end if;

  update public.interest_requests
  set status = 'accepted', accepted_at = now()
  where id = ex.id;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = s.registration_id
    and status = 'sent';

  return jsonb_build_object('ok', true,
                            'requests_used', v_used,
                            'max_requests', 8,
                            'ready_for_event', true);
end;
$$;

-- 5.10 link_my_requests (outgoing + incoming + accepted)
create or replace function public.link_my_requests(p_session_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  s record;
  v_sent jsonb;
  v_received jsonb;
  v_accepted_items jsonb;
begin
  select * into s from public.link_session_info(p_session_hash);

  select coalesce(jsonb_agg(
    jsonb_build_object('candidate_code', t.candidate_code, 'status', ir.status, 'created_at', ir.created_at)
    order by ir.created_at
  ), '[]'::jsonb)
  into v_sent
  from (
    select * from public.interest_requests
    where event_id = s.event_id
      and from_registration_id = s.registration_id
      and status = 'sent'
    order by created_at limit 8
  ) ir
  join public.registrations t on t.id = ir.to_registration_id;

  select coalesce(jsonb_agg(
    jsonb_build_object('candidate_code', t.candidate_code, 'status', ir.status, 'created_at', ir.created_at)
    order by ir.created_at
  ), '[]'::jsonb)
  into v_received
  from public.interest_requests ir
  join public.registrations t on t.id = ir.from_registration_id
  where ir.event_id = s.event_id
    and ir.to_registration_id = s.registration_id
    and ir.status in ('sent', 'accepted');

  select coalesce(jsonb_agg(
    jsonb_build_object('candidate_code', t.candidate_code, 'accepted_at', ir.accepted_at)
    order by ir.accepted_at
  ), '[]'::jsonb)
  into v_accepted_items
  from public.interest_requests ir
  join public.registrations t on t.id = ir.to_registration_id
  where ir.event_id = s.event_id
    and ir.from_registration_id = s.registration_id
    and ir.status = 'accepted';

  return jsonb_build_object(
    'ok', true,
    'items', v_sent,
    'received_items', v_received,
    'requests_used', jsonb_array_length(v_sent),
    'max_requests', 8,
    'accepted_items', v_accepted_items,
    'accepted_count', jsonb_array_length(v_accepted_items),
    'max_accepted', 4,
    'closes_at', s.closes_at,
    'server_now', now()
  );
end;
$$;

-- 5.11 link_withdraw_request
create or replace function public.link_withdraw_request(p_session_hash text, p_target_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  s record;
  v_used int;
begin
  select * into s from public.link_session_info(p_session_hash);

  update public.interest_requests ir
  set status = 'withdrawn', withdrawn_at = now()
  from public.registrations t
  where ir.event_id = s.event_id
    and ir.from_registration_id = s.registration_id
    and ir.to_registration_id = t.id
    and t.candidate_code = upper(trim(p_target_code))
    and ir.status in ('sent', 'accepted');

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id and from_registration_id = s.registration_id and status = 'sent';

  return jsonb_build_object('ok', true, 'requests_used', v_used, 'max_requests', 8);
end;
$$;

-- ============================================================================
-- SECTION 6 — Views
-- ============================================================================

drop view if exists public.public_profiles;
create view public.public_profiles
with (security_invoker = true) as
select r.id as registration_id,
       r.event_id,
       r.gender,
       r.candidate_code,
       r.photo_path,
       coalesce((
         select jsonb_object_agg(f.field_key, r.form_data -> f.field_key)
         from public.public_profile_fields f
         where r.form_data ? f.field_key
           and not (f.field_key = any (r.private_fields))
       ), '{}'::jsonb) as profile
from public.registrations r
where r.status = 'approved'
  and r.deleted_at is null;

drop view if exists public.admin_request_pairs;
create view public.admin_request_pairs
with (security_invoker = true) as
select ir.event_id,
       fr.candidate_code as from_code,
       tr.candidate_code as to_code,
       ir.status,
       ir.created_at,
       ir.accepted_at,
       (ir.status in ('sent', 'accepted') and exists (
          select 1 from public.interest_requests x
          where x.event_id = ir.event_id
            and x.from_registration_id = ir.to_registration_id
            and x.to_registration_id = ir.from_registration_id
            and x.status in ('sent', 'accepted')
       )) as is_mutual
from public.interest_requests ir
join public.registrations fr on fr.id = ir.from_registration_id
join public.registrations tr on tr.id = ir.to_registration_id;

-- ============================================================================
-- SECTION 7 — Row Level Security & policies
-- ============================================================================

alter table public.admins enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;
alter table public.audit_log enable row level security;
alter table public.access_links enable row level security;
alter table public.access_sessions enable row level security;
alter table public.interest_requests enable row level security;
alter table public.public_profile_fields enable row level security;

drop policy if exists "admins read their own row" on public.admins;
create policy "admins read their own row"
on public.admins
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "admins full access to events" on public.events;
create policy "admins full access to events"
on public.events
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "anon insert registration only" on public.registrations;
create policy "anon insert registration only"
on public.registrations
for insert
to anon
with check (
  status = 'pending'
  and candidate_code is null
  and admin_note is null
  and deleted_at is null
  and deleted_by is null
  and deleted_reason is null
  and coalesce(guardian_charge, 0) >= 0
  and photo_path is not null
  and id_card_path is not null
  and pg_column_size(form_data) < 100000
  and coalesce(cardinality(private_fields), 0) <= 100
);

drop policy if exists "admins full access to registrations" on public.registrations;
create policy "admins full access to registrations"
on public.registrations
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins full access to audit_log" on public.audit_log;
drop policy if exists "admin only can audit_log" on public.audit_log;
create policy "admins full access to audit_log"
on public.audit_log
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins read access_links" on public.access_links;
create policy "admins read access_links"
on public.access_links for select to authenticated
using (public.is_admin());

drop policy if exists "admins read interest_requests" on public.interest_requests;
create policy "admins read interest_requests"
on public.interest_requests for select to authenticated
using (public.is_admin());

drop policy if exists "admins manage public_profile_fields" on public.public_profile_fields;
create policy "admins manage public_profile_fields"
on public.public_profile_fields for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- SECTION 8 — Data backfills (safe to re-run)
-- ============================================================================

-- 8.1 reconcile old audit_log columns
update public.audit_log
set reg_id = coalesce(reg_id, registration_id),
    admin_user_id = coalesce(admin_user_id, admin_id)
where reg_id is null or admin_user_id is null;

-- 8.2 candidate phone from form_data
update public.registrations
set phone = nullif(regexp_replace(coalesce(form_data ->> 'phone', ''), '\D', '', 'g'), '')
where public.norm_phone(phone) is null
  and coalesce(form_data ->> 'phone', '') <> '';

-- 8.3 split legacy extra_guardian_charge into the two fees
update public.events
set overseas_fee = extra_guardian_charge,
    additional_member_fee = extra_guardian_charge
where extra_guardian_charge > 0
  and overseas_fee = 0
  and additional_member_fee = 0;

-- 8.4 friend requests enabled on all events + default for new events
alter table public.events
  alter column friend_requests_enabled set default true;
update public.events set friend_requests_enabled = true
where friend_requests_enabled = false;

-- ============================================================================
-- SECTION 9 — Privileges
-- ============================================================================

grant usage on schema public to anon, authenticated;

revoke all on all tables in schema public from anon;
grant insert on public.registrations to anon;

grant select, insert, update on public.registrations to authenticated;
grant select, insert, update on public.events to authenticated;
grant select on public.admins to authenticated;
grant select, insert on public.audit_log to authenticated;

revoke all on public.access_links, public.access_sessions,
  public.interest_requests, public.public_profile_fields
  from anon, authenticated;

grant select (id, event_id, registration_id, created_at, revoked_at,
              last_used_at, failed_attempts, locked_at)
  on public.access_links to authenticated;
grant select on public.interest_requests to authenticated;
grant select, insert, update, delete on public.public_profile_fields to authenticated;

grant all on public.access_links, public.access_sessions,
  public.interest_requests, public.public_profile_fields to service_role;

-- service_role must be able to read the base tables behind the views
-- (public_profiles is security_invoker).
grant select on public.registrations, public.events, public.admins,
  public.audit_log to service_role;

revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to service_role;

revoke all on public.admin_request_pairs from anon, authenticated;
grant select on public.admin_request_pairs to authenticated;

-- functions
revoke all on function public.get_open_event() from public, anon, authenticated;
grant execute on function public.get_open_event() to anon, authenticated;

revoke all on function public.get_open_events() from public, anon, authenticated;
grant execute on function public.get_open_events() to anon, authenticated;

revoke all on function public.event_registration_counts() from anon, authenticated, public;
grant execute on function public.event_registration_counts() to authenticated;

revoke all on function public.event_registration_gender_counts() from anon, authenticated, public;
grant execute on function public.event_registration_gender_counts() to authenticated;

revoke all on function public.approve_registration(uuid) from public, anon, authenticated;
grant execute on function public.approve_registration(uuid) to authenticated;

revoke all on function public.admin_generate_links(uuid) from public, anon, authenticated;
revoke all on function public.admin_regenerate_link(uuid) from public, anon, authenticated;
revoke all on function public.admin_revoke_link(uuid) from public, anon, authenticated;
revoke all on function public.admin_reset_link_lock(uuid) from public, anon, authenticated;
grant execute on function public.admin_generate_links(uuid) to authenticated;
grant execute on function public.admin_regenerate_link(uuid) to authenticated;
grant execute on function public.admin_revoke_link(uuid) to authenticated;
grant execute on function public.admin_reset_link_lock(uuid) to authenticated;

revoke all on function public.link_session_info(text) from public, anon, authenticated;
revoke all on function public.link_open_session(text, text) from public, anon, authenticated;
revoke all on function public.link_list_profiles(text, int, int) from public, anon, authenticated;
revoke all on function public.link_send_request(text, text) from public, anon, authenticated;
revoke all on function public.link_accept_request(text, text) from public, anon, authenticated;
revoke all on function public.link_withdraw_request(text, text) from public, anon, authenticated;
revoke all on function public.link_my_requests(text) from public, anon, authenticated;

grant execute on function public.link_session_info(text) to service_role;
grant execute on function public.link_open_session(text, text) to service_role;
grant execute on function public.link_list_profiles(text, int, int) to service_role;
grant execute on function public.link_send_request(text, text) to service_role;
grant execute on function public.link_accept_request(text, text) to service_role;
grant execute on function public.link_withdraw_request(text, text) to service_role;
grant execute on function public.link_my_requests(text) to service_role;

-- documentation
comment on table public.interest_requests is
  'Friend requests between registrants. Status: sent, withdrawn, accepted. Max 8 sent per user per event, max 4 accepted per user per event.';

-- ============================================================================
-- SECTION 10 — Storage bucket & policies
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('registration-files', 'registration-files', false)
on conflict (id) do nothing;

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/pjpeg','image/png','application/pdf']
where id = 'registration-files';

drop policy if exists "anon upload registration files only" on storage.objects;
create policy "anon upload registration files only"
on storage.objects
for insert
to anon
with check (
  bucket_id = 'registration-files'
  and lower(name) ~ '\.(jpe?g|jfif|png|pdf)$'
);

drop policy if exists "admins read registration files" on storage.objects;
create policy "admins read registration files"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'registration-files'
  and public.is_admin()
);

-- 022_candidate_purge.sql: admins may delete files when purging a candidate.
drop policy if exists "admins delete registration files" on storage.objects;
create policy "admins delete registration files"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'registration-files'
  and public.is_admin()
);

-- 023_profile_fields.sql: A8 profile card fields (event code, SL, allowlist).
create or replace view public.public_profiles
with (security_invoker = true) as
select r.id as registration_id,
       r.event_id,
       r.gender,
       r.candidate_code,
       r.photo_path,
       coalesce((
         select jsonb_object_agg(f.field_key, r.form_data -> f.field_key)
         from public.public_profile_fields f
         where r.form_data ? f.field_key
           and not (f.field_key = any (r.private_fields))
       ), '{}'::jsonb) as profile,
       e.event_code
from public.registrations r
join public.events e on e.id = r.event_id
where r.status = 'approved'
  and r.deleted_at is null;

revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to service_role;

insert into public.public_profile_fields (field_key, sort_order) values
  ('fullName', 10),
  ('birthDate', 20),
  ('height', 30),
  ('weight', 40),
  ('profession', 50),
  ('city', 60)
on conflict (field_key) do nothing;

create or replace function public.link_list_profiles(
  p_session_hash text,
  p_limit int default 100,
  p_offset int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  s record;
  v_items jsonb;
  v_used int;
begin
  select * into s from public.link_session_info(p_session_hash);

  select coalesce(jsonb_agg(jsonb_build_object(
           'serial', p.serial,
           'candidate_code', p.candidate_code,
           'event_code', p.event_code,
           'photo_path', p.photo_path,
           'profile', p.profile,
           'requested', exists (
             select 1 from public.interest_requests ir
             where ir.event_id = s.event_id
               and ir.from_registration_id = s.registration_id
               and ir.to_registration_id = p.registration_id
               and ir.status = 'sent'),
           'request_status', (
             select ir.status
             from public.interest_requests ir
             where ir.event_id = s.event_id
               and ir.from_registration_id = s.registration_id
               and ir.to_registration_id = p.registration_id
               and ir.status in ('sent', 'accepted')
             order by ir.created_at desc
             limit 1)
         ) order by p.serial), '[]'::jsonb)
  into v_items
  from (
    select pp.*,
           row_number() over (order by pp.candidate_code) as serial
    from public.public_profiles pp
    where pp.event_id = s.event_id
      and ((s.gender = 'man' and pp.gender = 'woman')
        or (s.gender = 'woman' and pp.gender = 'man'))
    order by pp.candidate_code
    limit least(greatest(p_limit, 1), 200)
    offset greatest(p_offset, 0)
  ) p;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id and from_registration_id = s.registration_id and status = 'sent';

  return jsonb_build_object(
    'ok', true,
    'items', v_items,
    'requests_used', v_used,
    'max_requests', s.max_requests,
    'closes_at', s.closes_at,
    'server_now', now()
  );
end;
$$;

revoke all on function public.link_list_profiles(text, int, int) from public, anon, authenticated;
grant execute on function public.link_list_profiles(text, int, int) to service_role;

-- =======================================================================
-- 024_request_lock.sql
-- A2: receiver cap (8 incoming), max 4 accepted meetings, auto-cancel.
-- =======================================================================

create or replace function public.link_send_request(p_session_hash text, p_target_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  s record;
  t public.registrations%rowtype;
  ex public.interest_requests%rowtype;
  v_used int;
  v_accepted int;
  v_target_received int;
  v_target_accepted int;
  v_existing boolean;
begin
  select * into s from public.link_session_info(p_session_hash);

  select * into t
  from public.registrations
  where registrations.event_id = s.event_id
    and registrations.candidate_code = upper(trim(p_target_code))
    and registrations.status = 'approved'
    and registrations.deleted_at is null
    and ((s.gender = 'man' and registrations.gender = 'woman')
      or (s.gender = 'woman' and registrations.gender = 'man'));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  perform pg_advisory_xact_lock(hashtext('link_req_' || s.registration_id::text));
  perform pg_advisory_xact_lock(hashtext('link_target_' || t.id::text));

  select count(*) into v_accepted
  from public.interest_requests
  where event_id = s.event_id
    and status = 'accepted'
    and (from_registration_id = s.registration_id or to_registration_id = s.registration_id);

  if v_accepted >= 4 then
    return jsonb_build_object('ok', false, 'error', 'accepted_limit_full',
                              'accepted_count', v_accepted, 'max_accepted', 4);
  end if;

  select * into ex
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = s.registration_id
    and to_registration_id = t.id;
  v_existing := found;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = s.registration_id
    and status = 'sent';

  if v_existing and ex.status = 'sent' then
    return jsonb_build_object('ok', false, 'error', 'already_sent',
                              'requests_used', v_used, 'max_requests', 8);
  end if;

  if v_used >= 8 then
    return jsonb_build_object('ok', false, 'error', 'sent_limit_full',
                              'requests_used', v_used, 'max_requests', 8);
  end if;

  select count(*) into v_target_received
  from public.interest_requests
  where event_id = s.event_id
    and to_registration_id = t.id
    and status in ('sent', 'accepted');

  if v_target_received >= 8 then
    return jsonb_build_object('ok', false, 'error', 'receiver_limit_full',
                              'received_count', v_target_received, 'max_received', 8);
  end if;

  select count(*) into v_target_accepted
  from public.interest_requests
  where event_id = s.event_id
    and status = 'accepted'
    and (from_registration_id = t.id or to_registration_id = t.id);

  if v_target_accepted >= 4 then
    return jsonb_build_object('ok', false, 'error', 'receiver_locked',
                              'accepted_count', v_target_accepted, 'max_accepted', 4);
  end if;

  if v_existing then
    update public.interest_requests
    set status = 'sent', withdrawn_at = null, created_at = now()
    where id = ex.id;
  else
    insert into public.interest_requests (event_id, from_registration_id, to_registration_id)
    values (s.event_id, s.registration_id, t.id);
  end if;

  return jsonb_build_object('ok', true, 'requests_used', v_used + 1, 'max_requests', 8);
end;
$$;

create or replace function public.link_accept_request(p_session_hash text, p_target_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  s record;
  sender public.registrations%rowtype;
  ex public.interest_requests%rowtype;
  v_accepted int;
  v_used int;
  v_cancelled int;
begin
  select * into s from public.link_session_info(p_session_hash);

  select * into sender
  from public.registrations
  where registrations.event_id = s.event_id
    and registrations.candidate_code = upper(trim(p_target_code))
    and registrations.status = 'approved'
    and registrations.deleted_at is null
    and ((s.gender = 'man' and registrations.gender = 'woman')
      or (s.gender = 'woman' and registrations.gender = 'man'));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  perform pg_advisory_xact_lock(hashtext('link_accept_req_' || s.registration_id::text));

  select * into ex
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = sender.id
    and to_registration_id = s.registration_id
    and status = 'sent'
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select count(*) into v_accepted
  from public.interest_requests
  where event_id = s.event_id
    and status = 'accepted'
    and (from_registration_id = s.registration_id or to_registration_id = s.registration_id);

  if v_accepted >= 4 then
    return jsonb_build_object('ok', false, 'error', 'accepted_limit_full',
                              'accepted_count', v_accepted, 'max_accepted', 4);
  end if;

  update public.interest_requests
  set status = 'accepted', accepted_at = now()
  where id = ex.id;

  v_accepted := v_accepted + 1;
  v_cancelled := 0;

  if v_accepted >= 4 then
    with cancelled as (
      update public.interest_requests
      set status = 'withdrawn', withdrawn_at = now()
      where event_id = s.event_id
        and status = 'sent'
        and (from_registration_id = s.registration_id or to_registration_id = s.registration_id)
      returning 1
    )
    select count(*) into v_cancelled from cancelled;
  end if;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id
    and from_registration_id = s.registration_id
    and status = 'sent';

  return jsonb_build_object('ok', true,
                            'requests_used', v_used,
                            'max_requests', 8,
                            'accepted_count', v_accepted,
                            'max_accepted', 4,
                            'locked', v_accepted >= 4,
                            'auto_cancelled', v_cancelled,
                            'ready_for_event', true);
end;
$$;

create or replace function public.link_my_requests(p_session_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  s record;
  v_sent jsonb;
  v_received jsonb;
  v_accepted_items jsonb;
  v_received_count int;
  v_accepted_count int;
begin
  select * into s from public.link_session_info(p_session_hash);

  select coalesce(jsonb_agg(
    jsonb_build_object('candidate_code', t.candidate_code, 'status', ir.status, 'created_at', ir.created_at)
    order by ir.created_at
  ), '[]'::jsonb)
  into v_sent
  from (
    select * from public.interest_requests
    where event_id = s.event_id
      and from_registration_id = s.registration_id
      and status = 'sent'
    order by created_at limit 8
  ) ir
  join public.registrations t on t.id = ir.to_registration_id;

  select coalesce(jsonb_agg(
    jsonb_build_object('candidate_code', t.candidate_code, 'status', ir.status, 'created_at', ir.created_at)
    order by ir.created_at
  ), '[]'::jsonb)
  into v_received
  from public.interest_requests ir
  join public.registrations t on t.id = ir.from_registration_id
  where ir.event_id = s.event_id
    and ir.to_registration_id = s.registration_id
    and ir.status in ('sent', 'accepted');

  select count(*) into v_received_count
  from public.interest_requests
  where event_id = s.event_id
    and to_registration_id = s.registration_id
    and status in ('sent', 'accepted');

  select coalesce(jsonb_agg(
    jsonb_build_object('candidate_code', x.other_code, 'accepted_at', x.accepted_at)
    order by x.accepted_at
  ), '[]'::jsonb)
  into v_accepted_items
  from (
    select ir.accepted_at,
           case
             when ir.from_registration_id = s.registration_id then tr.candidate_code
             else fr.candidate_code
           end as other_code
    from public.interest_requests ir
    join public.registrations fr on fr.id = ir.from_registration_id
    join public.registrations tr on tr.id = ir.to_registration_id
    where ir.event_id = s.event_id
      and ir.status = 'accepted'
      and (ir.from_registration_id = s.registration_id or ir.to_registration_id = s.registration_id)
  ) x;

  v_accepted_count := jsonb_array_length(v_accepted_items);

  return jsonb_build_object(
    'ok', true,
    'items', v_sent,
    'received_items', v_received,
    'requests_used', jsonb_array_length(v_sent),
    'max_requests', 8,
    'accepted_items', v_accepted_items,
    'accepted_count', v_accepted_count,
    'max_accepted', 4,
    'received_count', v_received_count,
    'max_received', 8,
    'locked', v_accepted_count >= 4,
    'closes_at', s.closes_at,
    'server_now', now()
  );
end;
$$;

create or replace function public.link_list_profiles(
  p_session_hash text,
  p_limit int default 100,
  p_offset int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  s record;
  v_items jsonb;
  v_used int;
  v_accepted int;
  v_received int;
begin
  select * into s from public.link_session_info(p_session_hash);

  select coalesce(jsonb_agg(jsonb_build_object(
           'serial', p.serial,
           'candidate_code', p.candidate_code,
           'event_code', p.event_code,
           'photo_path', p.photo_path,
           'profile', p.profile,
           'requested', exists (
             select 1 from public.interest_requests ir
             where ir.event_id = s.event_id
               and ir.from_registration_id = s.registration_id
               and ir.to_registration_id = p.registration_id
               and ir.status = 'sent'),
           'request_status', (
             select ir.status
             from public.interest_requests ir
             where ir.event_id = s.event_id
               and ir.from_registration_id = s.registration_id
               and ir.to_registration_id = p.registration_id
               and ir.status in ('sent', 'accepted')
             order by ir.created_at desc
             limit 1)
         ) order by p.serial), '[]'::jsonb)
  into v_items
  from (
    select pp.*,
           row_number() over (order by pp.candidate_code) as serial
    from public.public_profiles pp
    where pp.event_id = s.event_id
      and ((s.gender = 'man' and pp.gender = 'woman')
        or (s.gender = 'woman' and pp.gender = 'man'))
    order by pp.candidate_code
    limit least(greatest(p_limit, 1), 200)
    offset greatest(p_offset, 0)
  ) p;

  select count(*) into v_used
  from public.interest_requests
  where event_id = s.event_id and from_registration_id = s.registration_id and status = 'sent';

  select count(*) into v_accepted
  from public.interest_requests
  where event_id = s.event_id
    and status = 'accepted'
    and (from_registration_id = s.registration_id or to_registration_id = s.registration_id);

  select count(*) into v_received
  from public.interest_requests
  where event_id = s.event_id
    and to_registration_id = s.registration_id
    and status in ('sent', 'accepted');

  return jsonb_build_object(
    'ok', true,
    'items', v_items,
    'requests_used', v_used,
    'max_requests', s.max_requests,
    'accepted_count', v_accepted,
    'max_accepted', 4,
    'received_count', v_received,
    'max_received', 8,
    'locked', v_accepted >= 4,
    'closes_at', s.closes_at,
    'server_now', now()
  );
end;
$$;

revoke all on function public.link_send_request(text, text) from public, anon, authenticated;
revoke all on function public.link_accept_request(text, text) from public, anon, authenticated;
revoke all on function public.link_my_requests(text) from public, anon, authenticated;
revoke all on function public.link_list_profiles(text, int, int) from public, anon, authenticated;

grant execute on function public.link_send_request(text, text) to service_role;
grant execute on function public.link_accept_request(text, text) to service_role;
grant execute on function public.link_my_requests(text) to service_role;
grant execute on function public.link_list_profiles(text, int, int) to service_role;

comment on table public.interest_requests is
  'Friend requests between registrants. Status: sent, withdrawn, accepted. Max 8 outgoing per sender, max 8 incoming per receiver, max 4 accepted meetings per candidate. Pending requests auto-cancel when the 4th meeting is accepted.';

-- 025_volunteer_dashboard.sql
-- A1: volunteer dashboard (stalls, volunteers, device-bound links).

create table if not exists public.event_stalls (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  is_open boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (event_id, name)
);

create table if not exists public.event_volunteers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  phone text,
  stall_id uuid references public.event_stalls(id) on delete set null,
  token_hash text not null unique,
  claimed_at timestamptz,
  device_hash text,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists event_stalls_event_idx on public.event_stalls(event_id);
create index if not exists event_volunteers_event_idx on public.event_volunteers(event_id);
create index if not exists event_volunteers_stall_idx on public.event_volunteers(stall_id);

alter table public.event_stalls enable row level security;
alter table public.event_volunteers enable row level security;

drop policy if exists "admins read event_stalls" on public.event_stalls;
create policy "admins read event_stalls"
  on public.event_stalls for select to authenticated
  using (public.is_admin());

drop policy if exists "admins write event_stalls" on public.event_stalls;
create policy "admins write event_stalls"
  on public.event_stalls for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admins read event_volunteers" on public.event_volunteers;
create policy "admins read event_volunteers"
  on public.event_volunteers for select to authenticated
  using (public.is_admin());

-- Stalls are managed directly through PostgREST by authenticated admins.
grant select, insert, update, delete on public.event_stalls to authenticated;

-- Volunteers are listed directly, but the token hash is never granted.
grant select (id, event_id, name, phone, stall_id, claimed_at, device_hash, last_seen_at, revoked_at, created_at)
  on public.event_volunteers to authenticated;

revoke all on public.event_stalls from anon;
revoke all on public.event_volunteers from anon;

-- -----------------------------------------------------------------------
-- Admin volunteer functions (token is shown once; only the hash is stored)
-- -----------------------------------------------------------------------
create or replace function public.admin_create_volunteer(
  p_event_id uuid,
  p_name text,
  p_phone text default null,
  p_stall_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token text;
  v_id uuid;
  v_stall_event uuid;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Volunteer name is required.';
  end if;
  if not exists (select 1 from public.events where id = p_event_id) then
    raise exception 'Event not found.';
  end if;
  if p_stall_id is not null then
    select event_id into v_stall_event from public.event_stalls where id = p_stall_id;
    if v_stall_event is distinct from p_event_id then
      raise exception 'Stall does not belong to this event.';
    end if;
  end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  insert into public.event_volunteers (event_id, name, phone, stall_id, token_hash)
  values (p_event_id, trim(p_name), nullif(trim(coalesce(p_phone, '')), ''), p_stall_id,
          encode(sha256(convert_to(v_token, 'UTF8')), 'hex'))
  returning id into v_id;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'volunteer_create', null,
          'Created volunteer ' || v_id::text || ' for event ' || p_event_id::text);

  return jsonb_build_object('id', v_id, 'token', v_token);
end;
$$;

create or replace function public.admin_update_volunteer(
  p_id uuid,
  p_name text,
  p_phone text default null,
  p_stall_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event uuid;
  v_stall_event uuid;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Volunteer name is required.';
  end if;

  select event_id into v_event from public.event_volunteers where id = p_id;
  if not found then
    raise exception 'Volunteer not found.';
  end if;

  if p_stall_id is not null then
    select event_id into v_stall_event from public.event_stalls where id = p_stall_id;
    if v_stall_event is distinct from v_event then
      raise exception 'Stall does not belong to this event.';
    end if;
  end if;

  update public.event_volunteers
  set name = trim(p_name),
      phone = nullif(trim(coalesce(p_phone, '')), ''),
      stall_id = p_stall_id
  where id = p_id;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'volunteer_update', null, 'Updated volunteer ' || p_id::text);
end;
$$;

create or replace function public.admin_regenerate_volunteer_link(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if not exists (select 1 from public.event_volunteers where id = p_id) then
    raise exception 'Volunteer not found.';
  end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  update public.event_volunteers
  set token_hash = encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
      claimed_at = null,
      device_hash = null,
      last_seen_at = null
  where id = p_id;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'volunteer_link_regenerate', null, 'Regenerated volunteer link ' || p_id::text);

  return v_token;
end;
$$;

create or replace function public.admin_reset_volunteer_device(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  update public.event_volunteers
  set claimed_at = null, device_hash = null
  where id = p_id;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'volunteer_device_reset', null, 'Reset volunteer device ' || p_id::text);
end;
$$;

create or replace function public.admin_delete_volunteer(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;

  delete from public.event_volunteers where id = p_id;

  insert into public.audit_log (admin_user_id, action, reg_id, reason)
  values (auth.uid(), 'volunteer_delete', null, 'Deleted volunteer ' || p_id::text);
end;
$$;

revoke all on function public.admin_create_volunteer(uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public.admin_update_volunteer(uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public.admin_regenerate_volunteer_link(uuid) from public, anon, authenticated;
revoke all on function public.admin_reset_volunteer_device(uuid) from public, anon, authenticated;
revoke all on function public.admin_delete_volunteer(uuid) from public, anon, authenticated;

grant execute on function public.admin_create_volunteer(uuid, text, text, uuid) to authenticated;
grant execute on function public.admin_update_volunteer(uuid, text, text, uuid) to authenticated;
grant execute on function public.admin_regenerate_volunteer_link(uuid) to authenticated;
grant execute on function public.admin_reset_volunteer_device(uuid) to authenticated;
grant execute on function public.admin_delete_volunteer(uuid) to authenticated;

-- -----------------------------------------------------------------------
-- Volunteer dashboard (called ONLY by Edge Functions via service_role)
-- -----------------------------------------------------------------------

-- Claims the link for the first device and returns an error string when the
-- token is invalid/revoked or the request comes from another device.
create or replace function public.volunteer_validate(
  p_token_hash text,
  p_device_hash text
)
returns table (
  volunteer_id uuid,
  ev_id uuid,
  v_name text,
  v_stall_id uuid,
  err text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.event_volunteers%rowtype;
begin
  select * into v
  from public.event_volunteers
  where token_hash = p_token_hash
  for update;

  if not found or v.revoked_at is not null then
    return query select null::uuid, null::uuid, null::text, null::uuid, 'invalid_link'::text;
    return;
  end if;

  if v.claimed_at is null then
    update public.event_volunteers
    set claimed_at = now(), device_hash = p_device_hash, last_seen_at = now()
    where id = v.id;
  elsif v.device_hash is distinct from p_device_hash then
    return query select v.id, v.event_id, v.name, v.stall_id, 'device_mismatch'::text;
    return;
  else
    update public.event_volunteers
    set last_seen_at = now()
    where id = v.id;
  end if;

  return query select v.id, v.event_id, v.name, v.stall_id, null::text;
end;
$$;

create or replace function public.volunteer_payload(p_event_id uuid, p_volunteer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'ok', true,
    'event', jsonb_build_object(
      'event_code', e.event_code,
      'date', e.date
    ),
    'me', jsonb_build_object(
      'name', v.name,
      'stall_id', v.stall_id,
      'stall_name', s.name
    ),
    'counts', jsonb_build_object(
      'active_candidates', (
        select count(*) from public.registrations r
        where r.event_id = e.id
          and r.status = 'approved'
          and r.deleted_at is null
          and exists (
            select 1 from public.interest_requests ir
            where ir.event_id = e.id
              and ir.status in ('sent', 'accepted')
              and (ir.from_registration_id = r.id or ir.to_registration_id = r.id)
          )
      ),
      'sent_requests', (
        select count(*) from public.interest_requests ir
        where ir.event_id = e.id and ir.status = 'sent'
      ),
      'accepted_meetings', (
        select count(*) from public.interest_requests ir
        where ir.event_id = e.id and ir.status = 'accepted'
      ),
      'open_stalls', (
        select count(*) from public.event_stalls st
        where st.event_id = e.id and st.is_open
      ),
      'total_stalls', (
        select count(*) from public.event_stalls st
        where st.event_id = e.id
      ),
      'volunteers', (
        select count(*) from public.event_volunteers ev
        where ev.event_id = e.id and ev.revoked_at is null
      ),
      'volunteers_claimed', (
        select count(*) from public.event_volunteers ev
        where ev.event_id = e.id and ev.revoked_at is null and ev.claimed_at is not null
      )
    ),
    'stalls', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', st.id,
        'name', st.name,
        'is_open', st.is_open,
        'volunteers', coalesce((
          select jsonb_agg(ev.name order by ev.name)
          from public.event_volunteers ev
          where ev.stall_id = st.id and ev.revoked_at is null
        ), '[]'::jsonb)
      ) order by st.sort_order, st.name)
      from public.event_stalls st
      where st.event_id = e.id
    ), '[]'::jsonb),
    'volunteers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', ev.name,
        'stall_name', st.name,
        'claimed', ev.claimed_at is not null,
        'last_seen_at', ev.last_seen_at
      ) order by ev.name)
      from public.event_volunteers ev
      left join public.event_stalls st on st.id = ev.stall_id
      where ev.event_id = e.id and ev.revoked_at is null
    ), '[]'::jsonb),
    'active_candidates', coalesce((
      select jsonb_agg(r.candidate_code order by r.candidate_code)
      from public.registrations r
      where r.event_id = e.id
        and r.status = 'approved'
        and r.deleted_at is null
        and exists (
          select 1 from public.interest_requests ir
          where ir.event_id = e.id
            and ir.status in ('sent', 'accepted')
            and (ir.from_registration_id = r.id or ir.to_registration_id = r.id)
        )
    ), '[]'::jsonb)
  )
  into v_result
  from public.events e
  join public.event_volunteers v on v.id = p_volunteer_id
  left join public.event_stalls s on s.id = v.stall_id
  where e.id = p_event_id
    and v.event_id = e.id
    and v.revoked_at is null;

  return coalesce(v_result, jsonb_build_object('ok', false, 'error', 'invalid_link'));
end;
$$;

create or replace function public.volunteer_open(p_token_hash text, p_device_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v record;
begin
  if coalesce(p_device_hash, '') = '' then
    return jsonb_build_object('ok', false, 'error', 'device_invalid');
  end if;

  select * into v from public.volunteer_validate(p_token_hash, p_device_hash);

  if v.err is not null then
    return jsonb_build_object('ok', false, 'error', v.err);
  end if;

  return public.volunteer_payload(v.ev_id, v.volunteer_id);
end;
$$;

create or replace function public.volunteer_summary(p_token_hash text, p_device_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return public.volunteer_open(p_token_hash, p_device_hash);
end;
$$;

revoke all on function public.volunteer_validate(text, text) from public, anon, authenticated;
revoke all on function public.volunteer_payload(uuid, uuid) from public, anon, authenticated;
revoke all on function public.volunteer_open(text, text) from public, anon, authenticated;
revoke all on function public.volunteer_summary(text, text) from public, anon, authenticated;

grant execute on function public.volunteer_validate(text, text) to service_role;
grant execute on function public.volunteer_payload(uuid, uuid) to service_role;
grant execute on function public.volunteer_open(text, text) to service_role;
grant execute on function public.volunteer_summary(text, text) to service_role;

comment on table public.event_stalls is
  'Admin-managed meeting stalls for an event. Volunteers are assigned to one stall; is_open controls the dashboard view.';
comment on table public.event_volunteers is
  'Volunteers for an event. The personal link token is stored as a SHA-256 hash and is bound to the first device that opens it until an admin resets it.';

commit;

-- ============================================================================
-- DONE.
-- If you add new SQL later, append it to this file (before the final commit)
-- and it will run together with everything else.
-- ============================================================================
