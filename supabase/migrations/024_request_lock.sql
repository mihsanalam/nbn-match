-- =======================================================================
-- 024_request_lock.sql
-- A2: request limits on the event day.
--   * Receiver side is capped at 8 incoming requests (sent + accepted).
--   * A candidate can be part of at most 4 accepted meetings (both
--     directions), which locks further send/receive.
--   * When the 4th meeting is accepted, all remaining pending requests
--     involving that candidate are auto-cancelled (status -> withdrawn).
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

  -- Confirmed meetings for the sender, both directions.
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

  -- Receiver side caps: at most 8 incoming, and no new arrivals once the
  -- receiver already has 4 confirmed meetings.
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

  -- Fourth meeting confirmed: cancel every other pending request involving
  -- this candidate so no further send/receive can happen.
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

  -- Requests I sent (outgoing, still pending).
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

  -- Requests sent TO me (incoming, pending + accepted).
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

  -- Confirmed meetings, both directions.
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
