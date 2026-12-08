begin;

create table public.sourcing_rfq_owners (
  request_id uuid primary key references public.marketplace_requests(id) on delete cascade,
  assigned_to uuid not null references public.admins(id) on delete cascade
);
create index on public.sourcing_rfq_owners (assigned_to, request_id);
alter table public.sourcing_rfq_owners enable row level security;
revoke all on public.sourcing_rfq_owners from public, anon, authenticated, service_role;

create view public.sourcing_handoffs as
select r.id, r.project_title, r.service_type, r.location, r.status, r.deadline,
  r.description, r.drawing_urls, r.minimum_badge, r.tolerance_mm,
  review.note, review.created_at as handed_off_at, review.actor as handed_off_by,
  owner.assigned_to
from public.marketplace_requests r
join lateral (
  select state, note, created_at, actor from public.commercial_rfq_reviews
  where request_id = r.id order by id desc limit 1
) review on review.state = 'ready_for_sourcing'
left join public.sourcing_rfq_owners owner on owner.request_id = r.id
where r.status in ('Pending','Approved','Distributed','quotes_ready');
revoke all on public.sourcing_handoffs from public, anon, authenticated, service_role;

create function public.sourcing_can_work(rights jsonb, actor uuid, owner uuid) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(rights->>'master' = 'true' or rights->'departments'->>'sourcing' = 'lead'
    or (rights->'departments'->>'sourcing' = 'staff' and actor = owner), false)
$$;

create function public.sourcing_queue(actor uuid, queue text, page_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights), items as (
    select h.id, h.project_title, h.service_type, h.location, h.status, h.deadline, h.assigned_to, h.handed_off_at
    from public.sourcing_handoffs h cross join access
    where public.sourcing_can_work(rights, actor, h.assigned_to)
      and case queue
        when 'mine' then h.assigned_to = actor
        when 'unassigned' then h.assigned_to is null
        when 'bids' then h.status in ('Distributed','quotes_ready')
        when 'all' then true else false end
    order by h.handed_off_at, h.id offset greatest(page_offset, 0) limit 31
  )
  select coalesce(jsonb_agg(to_jsonb(items) order by handed_off_at, id), '[]'::jsonb) from items
$$;

create function public.sourcing_detail(actor uuid, target uuid, workshop_search text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare h public.sourcing_handoffs%rowtype; rights jsonb; candidates jsonb; invites jsonb;
begin
  rights := public.staff_access(actor);
  select * into h from public.sourcing_handoffs where id = target;
  if not found or not public.sourcing_can_work(rights, actor, h.assigned_to) then return null; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.company_name, x.id), '[]'::jsonb) into invites
  from (
    select v.id, v.company_name, n.status, n.created_at
    from public.vendor_notifications n join public.vendors v on v.id = n.vendor_id
    where n.request_id = target
    order by v.company_name, v.id
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.company_name, x.id), '[]'::jsonb) into candidates
  from (
    select v.id, v.company_name, v.location, v.services, v.verified_badge, c.tolerance_mm
    from public.vendors v join public.workshop_clearances c on c.vendor_id = v.id
    where h.status in ('Approved','Distributed') and v.available_for_large_work
      and c.tolerance_mm <= h.tolerance_mm
      and array_position(array['iron','bronze','silver','gold'], v.verified_badge)
        >= array_position(array['iron','bronze','silver','gold'], h.minimum_badge)
      and (coalesce(workshop_search, '') = '' or strpos(lower(v.company_name || ' ' || v.location
        || ' ' || array_to_string(v.services, ' ')), lower(workshop_search)) > 0)
      and not exists(select from public.vendor_notifications n where n.request_id = target and n.vendor_id = v.id)
      and public.cleared_workshop(v.id)
    order by v.company_name, v.id limit 31
  ) x;
  return to_jsonb(h) || jsonb_build_object('candidates', candidates, 'invitations', invites);
end;
$$;

create function public.sourcing_roster(actor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights)
  select case when rights->>'master' = 'true' or rights->'departments'->>'sourcing' = 'lead' then coalesce(
    (select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.name, a.id)
     from public.staff_departments d join public.admins a on a.id = d.admin_id
     where department = 'sourcing' and public.is_active_staff(a.id)), '[]'::jsonb)
    else null end from access
$$;

create function public.sourcing_assign(actor uuid, target uuid, owner uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare rights jsonb; previous uuid;
begin
  rights := public.staff_access(actor);
  if not coalesce(rights->>'master' = 'true' or rights->'departments'->>'sourcing' = 'lead', false)
    or (owner is not null and not coalesce(public.staff_access(owner)->'departments'->>'sourcing' in ('staff','lead'), false))
  then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('rfq/' || target::text, 0));
  if not exists(select from public.sourcing_handoffs where id = target) then return false; end if;
  select assigned_to into previous from public.sourcing_rfq_owners where request_id = target;
  if previous is not distinct from owner then return true; end if;
  if owner is null then
    delete from public.sourcing_rfq_owners where request_id = target;
  else
    insert into public.sourcing_rfq_owners(request_id, assigned_to) values(target, owner)
    on conflict(request_id) do update set assigned_to = excluded.assigned_to;
  end if;
  insert into public.activity_logs(actor_role, actor_id, entity_type, entity_id, action, description, metadata)
  values('admin', actor, 'rfq', target, 'sourcing_owner_changed', 'Changed the sourcing owner.',
    jsonb_build_object('previous_owner', previous, 'new_owner', owner));
  return true;
end;
$$;

create function public.sourcing_invite(actor uuid, target uuid, workshops uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare h public.sourcing_handoffs%rowtype; ids uuid[]; sent uuid[];
begin
  if workshops is null or cardinality(workshops) not between 1 and 30 or array_position(workshops, null) is not null
  then return -1; end if;
  perform pg_advisory_xact_lock(hashtextextended('rfq/' || target::text, 0));
  perform 1 from public.marketplace_requests where id = target for update;
  select * into h from public.sourcing_handoffs where id = target;
  if not found or not public.sourcing_can_work(public.staff_access(actor), actor, h.assigned_to)
    or h.status not in ('Approved','Distributed') or h.minimum_badge is null or h.tolerance_mm is null
  then return -1; end if;
  select array_agg(distinct chosen.id order by chosen.id) into ids from unnest(workshops) chosen(id)
  where not exists(select from public.vendor_notifications where request_id = target and vendor_id = chosen.id);
  if ids is null then return 0; end if;
  if exists (
    select from unnest(ids) chosen(id)
    where not exists(select from public.vendors v where v.id = chosen.id and v.available_for_large_work for share)
  ) then return -1; end if;

  -- The existing eligibility trigger validates workshop clearance and RFQ fit for each new invitation.
  with inserted as (
    insert into public.vendor_notifications(vendor_id, request_id)
    select id, target from unnest(ids) v(id) order by id
    on conflict(vendor_id, request_id) do nothing returning vendor_id
  ), notices as (
    insert into public.notifications(user_role, user_id, title, message, type, link)
    select 'vendor', vendor_id, 'New RFQ received',
      'RKISPro sent you "' || h.project_title || '" for quotation.', 'info', '/vendor/rfqs'
    from inserted returning user_id
  )
  select array_agg(user_id) into sent from notices;
  if sent is null then return 0; end if;
  update public.marketplace_requests set status = 'Distributed' where id = target and status = 'Approved';
  insert into public.activity_logs(actor_role, actor_id, entity_type, entity_id, action, description, metadata)
  values('admin', actor, 'rfq', target, 'sourcing_distributed', 'Invited workshops to quote from Sourcing.',
    jsonb_build_object('vendorIds', sent));
  return cardinality(sent);
end;
$$;

create function public.sourcing_can_read_file(actor uuid, file_ref text) returns boolean
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights)
  select exists(select from public.sourcing_handoffs h cross join access
    where file_ref = any(h.drawing_urls) and public.sourcing_can_work(rights, actor, h.assigned_to))
$$;

create function public.sourcing_workshops(actor uuid, page_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights), items as (
    select v.id, v.company_name, v.location, v.verification_status, v.verified_badge,
      a.assigned_to, followup.description as audit_note
    from public.vendors v cross join access
    left join public.admin_queue_assignments a on a.queue_type = 'vendor_audit' and a.item_id = v.id
    left join lateral (
      select description from public.activity_logs
      where entity_type = 'vendor' and entity_id = v.id and action = 'sourcing_audit_followup'
      order by created_at desc, id desc limit 1
    ) followup on true
    where v.verification_status = 'pending' and public.sourcing_can_work(rights, actor, a.assigned_to)
    order by v.company_name, v.id offset greatest(page_offset, 0) limit 31
  )
  select coalesce(jsonb_agg(to_jsonb(items) order by company_name,id), '[]'::jsonb) from items
$$;

create function public.sourcing_audit_update(actor uuid, target uuid, action text, owner uuid, note text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare rights jsonb; assigned uuid;
begin
  rights := public.staff_access(actor);
  if not coalesce(rights->>'master' = 'true' or rights->'departments'->>'sourcing' in ('lead','staff'), false)
  then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('vendor_audit/' || target::text, 0));
  perform 1 from public.vendors where id = target and verification_status = 'pending' for update;
  if not found then return false; end if;
  if action = 'assign' then
    if not coalesce(rights->>'master' = 'true' or rights->'departments'->>'sourcing' = 'lead', false)
      or (owner is not null and not coalesce(public.staff_access(owner)->'departments'->>'sourcing' in ('staff','lead'), false))
    then return false; end if;
    return public.set_admin_queue_owner('vendor_audit', target, owner, actor);
  end if;
  select assigned_to into assigned from public.admin_queue_assignments where queue_type = 'vendor_audit' and item_id = target;
  if not public.sourcing_can_work(rights, actor, assigned) or action is distinct from 'followup'
    or note is null or length(btrim(note)) not between 1 and 1000 then return false; end if;
  insert into public.activity_logs(actor_role, actor_id, entity_type, entity_id, action, description)
  values('admin', actor, 'vendor', target, 'sourcing_audit_followup', btrim(note));
  return true;
end;
$$;

revoke all on function public.sourcing_can_work(jsonb,uuid,uuid), public.sourcing_queue(uuid,text,integer),
  public.sourcing_detail(uuid,uuid,text), public.sourcing_roster(uuid), public.sourcing_assign(uuid,uuid,uuid),
  public.sourcing_invite(uuid,uuid,uuid[]), public.sourcing_can_read_file(uuid,text),
  public.sourcing_workshops(uuid,integer), public.sourcing_audit_update(uuid,uuid,text,uuid,text) from public, anon, authenticated;
grant execute on function public.sourcing_queue(uuid,text,integer), public.sourcing_detail(uuid,uuid,text),
  public.sourcing_roster(uuid), public.sourcing_assign(uuid,uuid,uuid), public.sourcing_invite(uuid,uuid,uuid[]),
  public.sourcing_can_read_file(uuid,text), public.sourcing_workshops(uuid,integer),
  public.sourcing_audit_update(uuid,uuid,text,uuid,text) to service_role;

commit;
