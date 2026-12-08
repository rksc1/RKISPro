begin;

create table public.operations_owners (
  kind text not null check (kind in ('project','visit')),
  item_id uuid not null,
  assigned_to uuid not null references public.admins(id) on delete cascade,
  primary key(kind,item_id)
);
create index on public.operations_owners(assigned_to,kind);

create table public.operations_updates (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('project','visit')),
  item_id uuid not null,
  state text not null check (state in ('on_track','blocked','awaiting_quality','awaiting_finance')),
  planned_date date,
  note text not null,
  actor uuid not null references public.admins(id),
  created_at timestamptz not null default now()
);
create index on public.operations_updates(kind,item_id,id desc);
alter table public.operations_owners enable row level security;
alter table public.operations_updates enable row level security;
revoke all on public.operations_owners, public.operations_updates from public, anon, authenticated, service_role;

create view public.operations_active_items as
select 'project'::text as kind, p.id, r.project_title as title, r.location, p.status,
  p.expected_delivery_date as recorded_date, p.created_at, coalesce(v.company_name,'') as workshop
from public.projects p join public.marketplace_requests r on r.id=p.request_id
left join public.vendors v on v.id=p.vendor_id where p.status in ('awarded','in_progress','on_hold')
union all
select 'visit', b.id, b.title, b.location, b.status, b.preferred_date, b.created_at, coalesce(v.company_name,'')
from public.quick_bookings b left join public.vendors v on v.id=b.assigned_vendor_id
where b.status in ('pending','assigned','accepted','in_progress');
revoke all on public.operations_active_items from public, anon, authenticated, service_role;

create function public.operations_can_work(rights jsonb, actor uuid, owner uuid) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(rights->>'master' = 'true' or rights->'departments'->>'operations' = 'lead'
    or (rights->'departments'->>'operations' = 'staff' and actor=owner),false)
$$;

create function public.operations_queue(actor uuid, item_kind text, queue text, page_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights), items as (
    select i.*, o.assigned_to, u.planned_date, u.state
    from public.operations_active_items i cross join access
    left join public.operations_owners o on o.kind=i.kind and o.item_id=i.id
    left join lateral (
      select planned_date,state from public.operations_updates
      where kind=i.kind and item_id=i.id order by id desc limit 1
    ) u on true
    where i.kind=item_kind and public.operations_can_work(rights,actor,o.assigned_to)
      and case queue
        when 'mine' then o.assigned_to=actor
        when 'unassigned' then o.assigned_to is null
        when 'awarded' then i.kind='project' and i.status='awarded'
        when 'quality' then u.state='awaiting_quality'
        when 'finance' then u.state='awaiting_finance'
        when 'at_risk' then i.status='on_hold' or u.state in ('blocked','awaiting_quality','awaiting_finance')
          or coalesce(u.planned_date,i.recorded_date) < (now() at time zone 'Asia/Kolkata')::date
          or (i.kind='project' and exists (
            select from public.project_milestones m where m.project_id=i.id
              and m.status not in ('completed','cancelled') and m.due_date < (now() at time zone 'Asia/Kolkata')::date
          ))
        when 'all' then true else false end
    order by i.created_at,i.id offset greatest(page_offset,0) limit 31
  )
  select coalesce(jsonb_agg(to_jsonb(items) order by created_at,id),'[]'::jsonb) from items
$$;

create function public.operations_detail(actor uuid, item_kind text, target uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; owner uuid; history jsonb; extra jsonb;
begin
  select to_jsonb(i),o.assigned_to into result,owner from public.operations_active_items i
  left join public.operations_owners o on o.kind=i.kind and o.item_id=i.id
  where i.kind=item_kind and i.id=target;
  if not found or not public.operations_can_work(public.staff_access(actor),actor,owner) then return null; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id desc),'[]'::jsonb) into history from (
    select u.id,u.state,u.planned_date,u.note,u.created_at,a.name as author
    from public.operations_updates u join public.admins a on a.id=u.actor
    where u.kind=item_kind and u.item_id=target order by u.id desc limit 20
  ) x;
  if item_kind='project' then
    select jsonb_build_object(
      'description',r.description,'drawing_urls',r.drawing_urls,
      'advance_recorded',coalesce(f.advance_received,0)>0,
      'qc_gates',coalesce((
        select jsonb_object_agg(g.gate,case when g.passed then 'passed' else 'rework' end)
        from (select distinct on (q.gate) q.gate,q.passed from public.qc_inspections q
          where q.project_id=p.id and q.gate between 1 and 3 order by q.gate,q.inspected_at desc,q.id desc) g
      ),'{}'::jsonb),
      'milestones',coalesce((
        select jsonb_agg(to_jsonb(m) order by m.due_date,m.id) from (
          select id,title,status,due_date from public.project_milestones
          where project_id=p.id order by due_date,id limit 30
        ) m
      ),'[]'::jsonb))
    into extra from public.projects p join public.marketplace_requests r on r.id=p.request_id
    left join public.project_financials f on f.project_id=p.id where p.id=target;
  else
    select jsonb_build_object('description',b.description,'urgency',b.urgency,
      'preferred_time',b.preferred_time,'safety_requirements',b.safety_requirements)
    into extra from public.quick_bookings b where b.id=target;
  end if;
  return result || coalesce(extra,'{}'::jsonb) || jsonb_build_object('assigned_to',owner,'history',history);
end;
$$;

create function public.operations_roster(actor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights)
  select case when rights->>'master' = 'true' or rights->'departments'->>'operations' = 'lead' then coalesce(
    (select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.name,a.id)
      from public.staff_departments d join public.admins a on a.id=d.admin_id
      where department='operations' and public.is_active_staff(a.id)), '[]'::jsonb)
    else null end from access
$$;

create function public.operations_change(actor uuid, item_kind text, target uuid, action text, value text,
  schedule date, note text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare rights jsonb; previous uuid; new_owner uuid;
begin
  rights := public.staff_access(actor);
  if not coalesce(rights->>'master' = 'true' or rights->'departments'->>'operations' in ('lead','staff'),false)
    or item_kind is null or item_kind not in ('project','visit') then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('operations/' || item_kind || '/' || target::text,0));
  if item_kind='project' then
    perform 1 from public.projects where id=target and status in ('awarded','in_progress','on_hold') for update;
  else
    perform 1 from public.quick_bookings where id=target and status in ('pending','assigned','accepted','in_progress') for update;
  end if;
  if not found then return false; end if;
  select assigned_to into previous from public.operations_owners where kind=item_kind and item_id=target;
  if action='assign' then
    if not coalesce(rights->>'master' = 'true' or rights->'departments'->>'operations' = 'lead',false) then return false; end if;
    if value is not null then
      new_owner:=value::uuid;
      if not coalesce(public.staff_access(new_owner)->'departments'->>'operations' in ('staff','lead'),false) then return false; end if;
    end if;
    if previous is not distinct from new_owner then return true; end if;
    if new_owner is null then
      delete from public.operations_owners where kind=item_kind and item_id=target;
    else
      insert into public.operations_owners(kind,item_id,assigned_to) values(item_kind,target,new_owner)
      on conflict(kind,item_id) do update set assigned_to=excluded.assigned_to;
    end if;
    insert into public.activity_logs(actor_role,actor_id,entity_type,entity_id,action,description,metadata)
    values('admin',actor,case item_kind when 'project' then 'project' else 'quick_booking' end,target,
      'operations_owner_changed','Changed the Operations owner.',jsonb_build_object('previous_owner',previous,'new_owner',new_owner));
    return true;
  end if;
  if action is distinct from 'update' or not public.operations_can_work(rights,actor,previous)
    or value is null or value not in ('on_track','blocked','awaiting_quality','awaiting_finance')
    or note is null or length(btrim(note)) not between 1 and 1000 then return false; end if;
  insert into public.operations_updates(kind,item_id,state,planned_date,note,actor)
  values(item_kind,target,value,schedule,btrim(note),actor);
  return true;
end;
$$;

create function public.operations_can_read_file(actor uuid, file_ref text) returns boolean
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights)
  select exists(
    select from public.projects p join public.marketplace_requests r on r.id=p.request_id
    cross join access left join public.operations_owners o on o.item_id=p.id and o.kind='project'
    where p.status in ('awarded','in_progress','on_hold') and file_ref=any(r.drawing_urls)
      and public.operations_can_work(rights,actor,o.assigned_to)
  )
$$;

revoke all on function public.operations_can_work(jsonb,uuid,uuid),public.operations_queue(uuid,text,text,integer),
  public.operations_detail(uuid,text,uuid),public.operations_roster(uuid),public.operations_change(uuid,text,uuid,text,text,date,text),
  public.operations_can_read_file(uuid,text) from public, anon, authenticated;
grant execute on function public.operations_queue(uuid,text,text,integer),public.operations_detail(uuid,text,uuid),
  public.operations_roster(uuid),public.operations_change(uuid,text,uuid,text,text,date,text),
  public.operations_can_read_file(uuid,text) to service_role;

commit;
