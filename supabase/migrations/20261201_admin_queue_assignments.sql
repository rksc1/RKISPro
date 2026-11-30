begin;

create table if not exists public.admin_queue_assignments (
  id uuid primary key default gen_random_uuid(),
  queue_type text not null check (queue_type in ('rfq', 'vendor_audit', 'quote', 'qc', 'payment', 'quick_booking')),
  item_id uuid not null,
  assigned_to uuid not null references public.admins(id) on delete cascade,
  assigned_by uuid not null references public.admins(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (queue_type, item_id)
);

create index if not exists admin_queue_assignments_assigned_to_idx
  on public.admin_queue_assignments (assigned_to, queue_type);
create index if not exists admin_queue_assignments_item_idx
  on public.admin_queue_assignments (queue_type, item_id);

alter table public.admin_queue_assignments enable row level security;
revoke all on public.admin_queue_assignments from public, anon, authenticated;
grant select, insert, update, delete on public.admin_queue_assignments to service_role;

commit;
