begin;

create table public.quality_owners (
  kind text not null check (kind in ('project','workshop')),
  item_id uuid not null,
  assigned_to uuid not null references public.admins(id) on delete cascade,
  primary key(kind,item_id)
);
create index on public.quality_owners(assigned_to,kind);
create table public.quality_reviews (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('project','workshop')),
  item_id uuid not null,
  state text not null check (state in ('under_review','follow_up','review_complete')),
  note text not null,
  actor uuid not null references public.admins(id),
  created_at timestamptz not null default now()
);
create index on public.quality_reviews(kind,item_id,id desc);
alter table public.quality_owners enable row level security;
alter table public.quality_reviews enable row level security;
revoke all on public.quality_owners,public.quality_reviews from public,anon,authenticated,service_role;

create view public.quality_items as
select 'project'::text as kind,p.id,r.project_title as title,r.location,p.status,p.created_at
from public.projects p join public.marketplace_requests r on r.id=p.request_id
where p.status in ('awarded','in_progress','on_hold')
union all
select 'workshop',v.id,v.company_name,v.location,v.verification_status,v.created_at
from public.vendors v where v.verification_status='pending';
revoke all on public.quality_items from public,anon,authenticated,service_role;

create function public.quality_can_work(rights jsonb,actor uuid,owner uuid) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(rights->>'master'='true' or rights->'departments'->>'quality'='lead'
    or (rights->'departments'->>'quality'='staff' and actor=owner),false)
$$;

create function public.quality_queue(actor uuid,item_kind text,queue text,page_offset integer) returns jsonb
language sql stable security definer set search_path='' as $$
  with access as (select public.staff_access(actor) as rights), items as (
    select i.*,o.assigned_to, latest.state, coalesce(ops.state='awaiting_quality',false) as operations_request
    from public.quality_items i cross join access
    left join public.quality_owners o on o.kind=i.kind and o.item_id=i.id
    left join lateral (
      select state from public.quality_reviews where kind=i.kind and item_id=i.id order by id desc limit 1
    ) latest on true
    left join lateral (
      select state from public.operations_updates where i.kind='project' and kind='project' and item_id=i.id order by id desc limit 1
    ) ops on true
    where i.kind=item_kind and public.quality_can_work(rights,actor,o.assigned_to)
      and case queue when 'mine' then o.assigned_to=actor
        when 'all' then true
        when 'unassigned' then o.assigned_to is null
        when 'handoff' then ops.state='awaiting_quality'
        when 'rework' then i.kind='project' and exists(
          select from public.qc_inspections q where q.project_id=i.id and q.gate between 1 and 3 and not q.passed
          and not exists(select from public.qc_inspections pass where pass.project_id=i.id and pass.gate=q.gate and pass.passed)
        )
        when 'follow_up' then latest.state='follow_up'
        else false end
    order by i.created_at,i.id offset greatest(page_offset,0) limit 31
  )
  select coalesce(jsonb_agg(to_jsonb(items) order by created_at,id),'[]'::jsonb) from items
$$;

create function public.quality_detail(actor uuid,item_kind text,target uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare item jsonb; owner uuid; history jsonb; extra jsonb;
begin
  select to_jsonb(i),o.assigned_to into item,owner from public.quality_items i
  left join public.quality_owners o on o.kind=i.kind and o.item_id=i.id where i.kind=item_kind and i.id=target;
  if not found or not public.quality_can_work(public.staff_access(actor),actor,owner) then return null; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id desc),'[]'::jsonb) into history from (
    select q.id,q.state,q.note,q.created_at,a.name as author
    from public.quality_reviews q join public.admins a on a.id=q.actor
    where q.kind=item_kind and q.item_id=target order by q.id desc limit 20
  ) x;
  if item_kind='project' then
    select jsonb_build_object(
      'drawing_urls',r.drawing_urls,'inspector_id',ins.profile_id,'inspector_name',ins.name,'inspector_active',ins.active,
      'handoff',(select case when state='awaiting_quality' then note end from public.operations_updates
        where kind='project' and item_id=target order by id desc limit 1),
      'gates',coalesce((
        select jsonb_object_agg(g.gate,case when g.passed then 'passed' else 'rework' end)
        from (select distinct on(q.gate) q.gate,q.passed from public.qc_inspections q
          where q.project_id=p.id and q.gate between 1 and 3 order by q.gate,q.inspected_at desc,q.id desc) g
      ),'{}'::jsonb),
      'inspections',coalesce((
        select jsonb_agg(to_jsonb(x) order by x.inspected_at desc,x.id desc) from (
          select q.id,q.gate,q.passed,q.evidence,q.inspected_at from public.qc_inspections q
          where q.project_id=p.id and q.gate between 1 and 3 order by q.inspected_at desc,q.id desc limit 20
        ) x
      ),'[]'::jsonb)
    ) into extra from public.projects p join public.marketplace_requests r on r.id=p.request_id
      left join public.qc_assignments a on a.project_id=p.id
      left join public.qc_inspectors ins on ins.profile_id=a.inspector where p.id=target;
  else
    select jsonb_build_object('tier',v.verified_badge,'audit_score',v.audit_score,'audited_at',v.audited_at,
      'handoff',(select description from public.activity_logs
        where entity_type='vendor' and entity_id=target and action='sourcing_audit_followup'
        order by created_at desc,id desc limit 1))
    into extra from public.vendors v where v.id=target;
  end if;
  return item || coalesce(extra,'{}'::jsonb) || jsonb_build_object('assigned_to',owner,'history',history);
end;
$$;

create function public.quality_roster(actor uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  with access as (select public.staff_access(actor) as rights)
  select case when rights->>'master'='true' or rights->'departments'->>'quality'='lead' then jsonb_build_object(
    'staff',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name) order by a.name,a.id)
      from public.staff_departments d join public.admins a on a.id=d.admin_id
      where d.department='quality' and public.is_active_staff(a.id)),'[]'::jsonb),
    'inspectors',coalesce((select jsonb_agg(jsonb_build_object('id',i.profile_id,'name',i.name) order by i.name,i.profile_id)
      from public.qc_inspectors i join auth.users u on u.id=i.profile_id
      where i.active and u.email_confirmed_at is not null),'[]'::jsonb)
  ) else null end from access
$$;

create function public.quality_change(actor uuid,item_kind text,target uuid,action text,value text,note text) returns boolean
language plpgsql security definer set search_path='' as $$
declare rights jsonb; previous uuid; member uuid; can_lead boolean;
begin
  rights:=public.staff_access(actor);
  can_lead:=coalesce(rights->>'master'='true' or rights->'departments'->>'quality'='lead',false);
  if not (can_lead or coalesce(rights->'departments'->>'quality'='staff',false))
    or item_kind is null or item_kind not in ('project','workshop') then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('quality/'||item_kind||'/'||target::text,0));
  if item_kind='project' then
    perform 1 from public.projects where id=target and status in ('awarded','in_progress','on_hold') for update;
  else
    perform 1 from public.vendors where id=target and verification_status='pending' for update;
  end if;
  if not found then return false; end if;
  if action='inspector' then
    if item_kind<>'project' or not can_lead or value is null then return false; end if;
    member:=value::uuid;
    perform 1 from public.qc_inspectors i join auth.users u on u.id=i.profile_id
      join public.projects p on p.id=target join public.vendors v on v.id=p.vendor_id
      where i.profile_id=member and i.active and u.email_confirmed_at is not null
        and i.profile_id is distinct from v.profile_id
        and upper(btrim(i.partner_pan)) is distinct from upper(btrim(v.pan_number))
      for share of i,u,v;
    if not found then return false; end if;
    select inspector into previous from public.qc_assignments where project_id=target;
    if previous is not distinct from member then return true; end if;
    insert into public.qc_assignments(project_id,inspector) values(target,member)
      on conflict(project_id) do update set inspector=excluded.inspector;
  elsif action='assign' then
    if not can_lead then return false; end if;
    member:=value::uuid;
    if member is not null and not coalesce(public.staff_access(member)->'departments'->>'quality' in ('lead','staff'),false)
      then return false; end if;
    select assigned_to into previous from public.quality_owners where kind=item_kind and item_id=target;
    if previous is not distinct from member then return true; end if;
    if member is null then
      delete from public.quality_owners where kind=item_kind and item_id=target;
    else
      insert into public.quality_owners(kind,item_id,assigned_to) values(item_kind,target,member)
        on conflict(kind,item_id) do update set assigned_to=excluded.assigned_to;
    end if;
  elsif action='review' then
    select assigned_to into previous from public.quality_owners where kind=item_kind and item_id=target;
    if not public.quality_can_work(rights,actor,previous) or value is null
      or value not in ('under_review','follow_up','review_complete')
      or note is null or length(btrim(note)) not between 1 and 1000 then return false; end if;
    insert into public.quality_reviews(kind,item_id,state,note,actor) values(item_kind,target,value,btrim(note),actor);
    return true;
  else return false;
  end if;
  insert into public.activity_logs(actor_role,actor_id,entity_type,entity_id,action,description,metadata)
  values('admin',actor,case item_kind when 'project' then 'project' else 'vendor' end,target,
    case action when 'inspector' then 'quality_inspector_assigned' else 'quality_owner_changed' end,
    case action when 'inspector' then 'Assigned the independent inspector.' else 'Changed the Quality owner.' end,
    jsonb_build_object('previous',previous,'current',member));
  return true;
end;
$$;

create function public.quality_can_read_file(actor uuid,file_ref text) returns boolean
language sql stable security definer set search_path='' as $$
  with access as (select public.staff_access(actor) as rights)
  select exists(select from public.projects p join public.marketplace_requests r on r.id=p.request_id
    cross join access left join public.quality_owners o on o.kind='project' and o.item_id=p.id
    where p.status in ('awarded','in_progress','on_hold') and file_ref=any(r.drawing_urls)
      and public.quality_can_work(rights,actor,o.assigned_to))
$$;

create function public.quality_feedback_for_operations(actor uuid,target uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select (select jsonb_build_object('state',q.state,'note',q.note,'created_at',q.created_at)
    from public.quality_reviews q where q.kind='project' and q.item_id=p.id order by q.id desc limit 1)
  from public.projects p left join public.operations_owners o on o.kind='project' and o.item_id=p.id
  where p.id=target and p.status in ('awarded','in_progress','on_hold')
    and public.operations_can_work(public.staff_access(actor),actor,o.assigned_to)
$$;

revoke all on function public.quality_can_work(jsonb,uuid,uuid),public.quality_queue(uuid,text,text,integer),
  public.quality_detail(uuid,text,uuid),public.quality_roster(uuid),public.quality_change(uuid,text,uuid,text,text,text),
  public.quality_can_read_file(uuid,text),public.quality_feedback_for_operations(uuid,uuid) from public,anon,authenticated;
grant execute on function public.quality_queue(uuid,text,text,integer),public.quality_detail(uuid,text,uuid),
  public.quality_roster(uuid),public.quality_change(uuid,text,uuid,text,text,text),
  public.quality_can_read_file(uuid,text),public.quality_feedback_for_operations(uuid,uuid) to service_role;

commit;
