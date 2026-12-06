-- =======================================================================
-- 025_volunteer_dashboard.sql
-- A1: simple volunteer dashboard.
--   * Admin-managed stalls per event (open/close).
--   * Volunteers with a one-time personal link.
--   * The first device that opens the link is bound to it; any other
--     device gets device_mismatch until an admin resets it.
--   * Dashboard exposes only a small summary: active candidate codes,
--     request/meeting counts, open stalls, and volunteer assignments.
-- =======================================================================

begin;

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
