begin;

-- Admins must be pre-created in public.admins. The auth trigger may then
-- create an admin profile only for that exact, allow-listed email.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
  is_preapproved_admin boolean := exists (
    select 1 from public.admins a
    where lower(a.email) = lower(new.email)
  );
begin
  if requested_role = 'admin' and not is_preapproved_admin then
    requested_role := 'customer';
  elsif requested_role not in ('customer', 'vendor', 'admin') then
    requested_role := 'customer';
  end if;

  insert into public.profiles (
    id, email, role, full_name, status, is_approved
  )
  values (
    new.id,
    lower(new.email),
    requested_role,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    case when requested_role = 'vendor' then 'pending' else 'active' end,
    requested_role <> 'vendor'
  )
  on conflict (id) do update set
    email = excluded.email,
    role = case when is_preapproved_admin then 'admin' else public.profiles.role end,
    status = case when is_preapproved_admin then 'active' else public.profiles.status end,
    updated_at = now();

  return new;
end;
$$;

-- Safe one-time reconciliation for admins whose Auth email already matches.
update public.admins a
set auth_user_id = u.id
from auth.users u
where a.auth_user_id is null
  and lower(a.email) = lower(u.email);

insert into public.profiles (id, email, role, full_name, status, is_approved)
select u.id, lower(u.email), 'admin', a.name, 'active', true
from public.admins a
join auth.users u on lower(u.email) = lower(a.email)
where a.auth_user_id = u.id
on conflict (id) do update set
  email = excluded.email,
  role = 'admin',
  full_name = excluded.full_name,
  status = 'active',
  is_approved = true,
  updated_at = now();

commit;
