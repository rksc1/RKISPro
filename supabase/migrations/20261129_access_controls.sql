begin;
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
begin
  if requested_role not in ('customer', 'vendor') then
    requested_role := 'customer';
  end if;

  insert into public.profiles (
    id,
    email,
    role,
    full_name,
    status,
    is_approved
  )
  values (
    new.id,
    lower(new.email),
    requested_role,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    case when requested_role = 'vendor' then 'pending' else 'active' end,
    requested_role <> 'vendor'
  )
  on conflict (id) do update
    set
      email = excluded.email,
      updated_at = now();

  return new;
end;
$$;

alter table public.admins add column if not exists auth_user_id uuid unique references auth.users(id) on delete set null;

-- Application sessions use server cookies. Browser database roles have no table access.
do $$
declare
  target text;
begin
  foreach target in array array[
    'profiles','admins','customers','vendors','marketplace_requests','vendor_notifications',
    'vendor_quotes','projects','project_milestones','project_messages','notifications',
    'activity_logs','payments','project_financials','quick_bookings','reviews','vendor_audits'
  ] loop
    if to_regclass(format('public.%I', target)) is not null then
      execute format('alter table public.%I enable row level security', target);
      execute format('drop policy if exists "Service role bypass" on public.%I', target);
      execute format('revoke all on public.%I from public, anon, authenticated', target);
      execute format('grant select, insert, update, delete on public.%I to service_role', target);
    end if;
  end loop;

  if to_regprocedure('public.accept_bid(uuid,uuid,uuid,uuid,numeric)') is not null then
    revoke all on function public.accept_bid(uuid,uuid,uuid,uuid,numeric) from public, anon, authenticated;
  end if;
end;
$$;

-- Only the server may call this with the identity from its verified session.
create or replace function public.can_read_private_file(file_ref text, actor_role text, actor_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case
    when actor_role = 'admin' then exists (
      select 1 from public.admins a join public.profiles f on f.id = a.auth_user_id
      where a.id = actor_id and f.role = 'admin' and f.status = 'active')
    when actor_role not in ('customer','vendor') then false
    when actor_role = 'vendor' and not exists (
      select 1 from public.vendors v where v.id = actor_id and v.status = 'Approved' and not v.is_suspended
    ) then false
    else exists (
      select 1 from public.marketplace_requests r where file_ref = any(r.drawing_urls)
        and ((actor_role = 'customer' and r.customer_id = actor_id) or (actor_role = 'vendor' and exists (
          select 1 from public.vendor_notifications n where n.request_id = r.id and n.vendor_id = actor_id)))
      union all
      select 1 from public.vendor_notifications n where file_ref = any(n.quote_file_urls) and actor_role = 'vendor' and n.vendor_id = actor_id
      union all
      select 1 from public.vendor_quotes q join public.marketplace_requests r on r.id = q.request_id
        where q.attachment_url = file_ref and ((actor_role = 'vendor' and q.vendor_id = actor_id)
          or (actor_role = 'customer' and r.customer_id = actor_id and q.status in ('approved','selected','not_selected')))
      union all
      select 1 from public.quick_bookings b where file_ref = any(b.images)
        and ((actor_role = 'customer' and b.customer_id = actor_id) or (actor_role = 'vendor' and b.assigned_vendor_id = actor_id))
      union all
      select 1 from public.projects p where ((actor_role = 'customer' and p.customer_id = actor_id)
        or (actor_role = 'vendor' and p.vendor_id = actor_id))
        and ((to_jsonb(p)->>'proforma_invoice_url') = file_ref or exists (select 1 from public.project_milestones m where m.project_id = p.id and file_ref = any(m.attachment_urls))
          or exists (select 1 from public.project_messages m where m.project_id = p.id and file_ref = any(m.attachment_urls)))
      union all
      select 1 from public.vendors v where actor_role = 'vendor' and v.id = actor_id and (v.id_proof_url = file_ref or file_ref = any(v.verification_documents))
    )
  end;
$$;
revoke all on function public.can_read_private_file(text,text,uuid) from public, anon, authenticated;
grant execute on function public.can_read_private_file(text,text,uuid) to service_role;

commit;
