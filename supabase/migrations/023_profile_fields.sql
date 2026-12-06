-- =======================================================================
-- 023_profile_fields.sql
-- A8: Event-day profile card fields in a fixed order.
--   * expose the event code on the public profile
--   * return an SL (list position) and event_code from link_list_profiles
--   * allowlist the detail fields the client wants on the card
-- =======================================================================

begin;

-- Public profile now also carries the event code.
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

-- Fields shown on the shared profile card (do not overwrite admin choices).
insert into public.public_profile_fields (field_key, sort_order) values
  ('fullName', 10),
  ('birthDate', 20),
  ('height', 30),
  ('weight', 40),
  ('profession', 50),
  ('city', 60)
on conflict (field_key) do nothing;

-- Return the SL (stable position ordered by candidate code) and event code.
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

commit;
