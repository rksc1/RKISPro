begin;

create table public.master_admins (
  admin_id uuid primary key references public.admins(id) on delete cascade
);
create table public.staff_departments (
  admin_id uuid not null references public.admins(id) on delete cascade,
  department text not null check (department in ('commercial','sourcing','operations','quality','finance')),
  level text not null check (level in ('staff','lead')),
  primary key (admin_id, department)
);
create table public.staff_department_history (
  id bigint generated always as identity primary key,
  admin_id uuid not null, department text not null, previous_level text, new_level text,
  changed_by uuid not null, changed_at timestamptz not null default now()
);
create table public.commercial_rfq_reviews (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.marketplace_requests(id) on delete cascade,
  state text not null check (state in ('in_review','waiting_on_buyer','ready_for_sourcing')),
  note text not null, actor uuid not null, created_at timestamptz not null default now()
);
create index on public.commercial_rfq_reviews (request_id, id desc);

alter table public.master_admins enable row level security;
alter table public.staff_departments enable row level security;
alter table public.staff_department_history enable row level security;
alter table public.commercial_rfq_reviews enable row level security;
revoke all on public.master_admins, public.staff_departments, public.staff_department_history, public.commercial_rfq_reviews
  from public, anon, authenticated, service_role;

create function public.is_active_staff(member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.admins a join public.profiles p on p.id = a.auth_user_id
    join auth.users u on u.id = p.id
    where a.id = member and p.role = 'admin' and p.status = 'active'
      and u.email_confirmed_at is not null and not public.is_qc_identity(p.id)
  )
$$;

create function public.staff_access(member uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.is_active_staff(member) then null else jsonb_build_object(
    'master', exists(select from public.master_admins where admin_id = member),
    'departments', coalesce((
      select jsonb_object_agg(department, level) from public.staff_departments where admin_id = member
    ), '{}'::jsonb)
  ) end
$$;

create function public.staff_roster(actor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.staff_access(actor)->>'master' = 'true' then coalesce(
    (select jsonb_agg(jsonb_build_object(
      'id', a.id, 'name', a.name, 'email', a.email, 'access', public.staff_access(a.id)
    ) order by a.name, a.id) from public.admins a), '[]'::jsonb)
    else null end
$$;

create function public.commercial_staff(actor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights)
  select case when rights->>'master' = 'true' or rights->'departments'->>'commercial' = 'lead' then coalesce(
    (select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.name, a.id)
      from public.staff_departments d join public.admins a on a.id = d.admin_id
      where d.department = 'commercial' and public.is_active_staff(a.id)), '[]'::jsonb)
    else null end from access
$$;

create function public.set_staff_department(actor uuid, member uuid, team text, permission text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare previous text;
begin
  if public.staff_access(actor)->>'master' is distinct from 'true'
    or team is null or team not in ('commercial','sourcing','operations','quality','finance')
    or (permission is not null and permission not in ('staff','lead'))
    or not exists (select 1 from public.admins where id = member)
    or (permission is not null and not public.is_active_staff(member))
  then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(member::text || '/' || team, 0));
  select level into previous from public.staff_departments where admin_id = member and department = team;
  if previous is not distinct from permission then return true; end if;
  if permission is null then
    delete from public.staff_departments where admin_id = member and department = team;
  else
    insert into public.staff_departments(admin_id, department, level) values (member, team, permission)
    on conflict (admin_id, department) do update set level = excluded.level;
  end if;
  insert into public.staff_department_history(admin_id, department, previous_level, new_level, changed_by)
    values (member, team, previous, permission, actor);
  return true;
end;
$$;

create function public.commercial_rfqs(actor uuid, queue text, target uuid, page_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with access as (select public.staff_access(actor) as rights),
  records as (
    select r.id, r.project_title, r.service_type, r.location, r.status, r.created_at,
      a.assigned_to, coalesce(last_review.state, 'in_review') as state,
      case when target is not null then r.description end as description,
      case when target is not null then r.drawing_urls end as drawing_urls,
      case when target is not null then last_review.note end as note
    from public.marketplace_requests r
    cross join access
    left join public.admin_queue_assignments a on a.queue_type = 'rfq' and a.item_id = r.id
    left join lateral (
      select review.state, review.note from public.commercial_rfq_reviews review
      where review.request_id = r.id order by review.id desc limit 1
    ) last_review on true
    where (rights->>'master' = 'true' or rights->'departments'->>'commercial' in ('lead','staff'))
      and (rights->>'master' = 'true' or rights->'departments'->>'commercial' = 'lead' or a.assigned_to = actor)
      and r.status in ('Pending','Approved')
      and (target is null or r.id = target)
      and case queue
        when 'mine' then a.assigned_to = actor
        when 'unassigned' then a.assigned_to is null
        when 'overdue' then r.created_at <= now() - interval '6 hours'
          and r.status = 'Pending' and coalesce(last_review.state,'in_review') = 'in_review'
        when 'waiting' then last_review.state = 'waiting_on_buyer'
        when 'ready' then last_review.state = 'ready_for_sourcing'
        when 'all' then true
        else false end
    order by r.created_at, r.id
    offset greatest(page_offset, 0) limit 31
  )
  select coalesce(jsonb_agg(to_jsonb(records) order by created_at, id), '[]'::jsonb) from records
$$;

create function public.commercial_rfq_change(actor uuid, target uuid, action text, value text, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare rights jsonb; owner uuid; member_access jsonb;
begin
  rights := public.staff_access(actor);
  if not coalesce(rights->>'master' = 'true' or rights->'departments'->>'commercial' in ('lead','staff'), false)
  then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('rfq/' || target::text, 0));
  perform 1 from public.marketplace_requests where id = target and status in ('Pending','Approved') for update;
  if not found then return false; end if;
  if action = 'assign' then
    if not coalesce(rights->>'master' = 'true' or rights->'departments'->>'commercial' = 'lead', false)
    then return false; end if;
    if value is not null then
      owner := value::uuid;
      member_access := public.staff_access(owner);
      if not coalesce(member_access->'departments'->>'commercial' in ('lead','staff'), false)
      then return false; end if;
    end if;
    return public.set_admin_queue_owner('rfq', target, owner, actor);
  end if;
  if action is distinct from 'review' or value is null
    or value not in ('in_review','waiting_on_buyer','ready_for_sourcing')
    or note is null or length(btrim(note)) not between 1 and 1000
    or not coalesce(rights->>'master' = 'true' or rights->'departments'->>'commercial' = 'lead'
      or exists(select from public.admin_queue_assignments where queue_type = 'rfq' and item_id = target and assigned_to = actor), false)
  then return false; end if;
  insert into public.commercial_rfq_reviews(request_id,state,note,actor) values(target,value,btrim(note),actor);
  return true;
end;
$$;

create function public.commercial_can_read_file(actor uuid, file_ref text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select from public.marketplace_requests r
    left join public.admin_queue_assignments a on a.queue_type = 'rfq' and a.item_id = r.id
    cross join lateral (select public.staff_access(actor) as rights) access
    where file_ref = any(r.drawing_urls) and r.status in ('Pending','Approved')
      and (rights->'departments'->>'commercial' = 'lead'
        or (rights->'departments'->>'commercial' = 'staff' and a.assigned_to = actor))
  )
$$;

revoke all on function public.is_active_staff(uuid), public.staff_access(uuid), public.staff_roster(uuid),
  public.set_staff_department(uuid,uuid,text,text), public.commercial_rfqs(uuid,text,uuid,integer),
  public.commercial_rfq_change(uuid,uuid,text,text,text), public.commercial_can_read_file(uuid,text), public.commercial_staff(uuid)
  from public, anon, authenticated;
grant execute on function public.staff_access(uuid), public.staff_roster(uuid),
  public.set_staff_department(uuid,uuid,text,text), public.commercial_rfqs(uuid,text,uuid,integer),
  public.commercial_rfq_change(uuid,uuid,text,text,text), public.commercial_can_read_file(uuid,text), public.commercial_staff(uuid)
  to service_role;

commit;
