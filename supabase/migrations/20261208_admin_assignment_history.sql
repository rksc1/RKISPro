begin;

create table public.admin_queue_assignment_history (
  id bigint generated always as identity primary key,
  queue_type text not null,
  item_id uuid not null,
  previous_owner uuid,
  new_owner uuid,
  changed_by uuid not null,
  changed_at timestamptz not null default now()
);
create index on public.admin_queue_assignment_history (queue_type, item_id, id desc);
alter table public.admin_queue_assignment_history enable row level security;
revoke all on public.admin_queue_assignment_history from public, anon, authenticated;
grant select on public.admin_queue_assignment_history to service_role;

create function public.set_admin_queue_owner(kind text, target uuid, owner uuid, actor uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  target_exists boolean;
  previous uuid;
begin
  if not exists (
    select 1 from public.admins a join public.profiles p on p.id = a.auth_user_id
    where a.id = actor and p.role = 'admin' and p.status = 'active'
      and not public.is_qc_identity(p.id)
  ) or (owner is not null and not exists (
    select 1 from public.admins a join public.profiles p on p.id = a.auth_user_id
    where a.id = owner and p.role = 'admin' and p.status = 'active'
      and not public.is_qc_identity(p.id)
  )) then return false; end if;

  target_exists := case kind
    when 'rfq' then exists (select 1 from public.marketplace_requests where id = target)
    when 'vendor_audit' then exists (select 1 from public.vendors where id = target)
    when 'quote' then exists (select 1 from public.vendor_quotes where id = target)
    when 'qc' then exists (select 1 from public.project_milestones where id = target)
    when 'payment' then exists (select 1 from public.payments where id = target)
    when 'quick_booking' then exists (select 1 from public.quick_bookings where id = target)
    else false end;
  if not target_exists then return false; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(kind || '/' || target::text, 0));
  select assigned_to into previous from public.admin_queue_assignments
    where queue_type = kind and item_id = target;
  if previous is not distinct from owner then return true; end if;

  if owner is null then
    delete from public.admin_queue_assignments where queue_type = kind and item_id = target;
  else
    insert into public.admin_queue_assignments (queue_type, item_id, assigned_to, assigned_by)
      values (kind, target, owner, actor)
    on conflict (queue_type, item_id) do update
      set assigned_to = excluded.assigned_to, assigned_by = excluded.assigned_by, updated_at = now();
  end if;
  insert into public.admin_queue_assignment_history (queue_type, item_id, previous_owner, new_owner, changed_by)
    values (kind, target, previous, owner, actor);
  return true;
end;
$$;
revoke all on function public.set_admin_queue_owner(text, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_admin_queue_owner(text, uuid, uuid, uuid) to service_role;
revoke insert, update, delete on public.admin_queue_assignments from service_role;

commit;
