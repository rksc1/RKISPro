begin;

create table public.finance_owners (
  project_id uuid primary key references public.projects(id) on delete cascade,
  assigned_to uuid not null references public.admins(id) on delete cascade
);
create index on public.finance_owners(assigned_to,project_id);
create table public.finance_payment_checks (
  payment_id uuid primary key references public.payments(id) on delete cascade,
  evidence_ref text not null, checked_by uuid not null references public.admins(id),
  amount numeric not null, refunded_amount numeric not null, payment_status text not null,
  checked_at timestamptz not null default now()
);
create table public.finance_payout_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  release_id uuid not null references public.qc_inspections(id),
  amount numeric not null check (amount>0 and amount=round(amount,2)),
  preparation_note text not null,
  prepared_by uuid not null references public.admins(id),
  prepared_at timestamptz not null default now(),
  status text not null default 'submitted' check(status in ('submitted','approved','rejected','recorded')),
  reviewed_by uuid references public.admins(id), reviewed_at timestamptz, review_note text,
  payment_id uuid unique references public.payments(id), recorded_at timestamptz,
  check (reviewed_by is null or reviewed_by<>prepared_by)
);
create index on public.finance_payout_requests(project_id,status,prepared_at desc);
create unique index finance_payout_open_duplicate on public.finance_payout_requests(project_id,release_id,amount)
  where status in ('submitted','approved');

alter table public.finance_owners enable row level security;
alter table public.finance_payment_checks enable row level security;
alter table public.finance_payout_requests enable row level security;
revoke all on public.finance_owners,public.finance_payment_checks,public.finance_payout_requests
  from public,anon,authenticated,service_role;

create function public.finance_can_work(rights jsonb,actor uuid,owner uuid) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(rights->>'master'='true' or rights->'departments'->>'finance'='lead'
    or (rights->'departments'->>'finance'='staff' and actor=owner),false)
$$;

create function public.finance_workspace_queue(actor uuid,queue text,page_offset integer) returns jsonb
language sql stable security definer set search_path='' as $$
  with access as (select public.staff_access(actor) as rights), items as (
    select p.id,r.project_title as title,p.status,o.assigned_to,
      coalesce(ops.state='awaiting_finance',false) as operations_request,
      coalesce(f.pending_customer_balance,0) as pending_customer_balance,
      coalesce(f.pending_vendor_payout,0) as pending_vendor_payout,
      p.created_at
    from public.projects p join public.marketplace_requests r on r.id=p.request_id
    cross join access left join public.finance_owners o on o.project_id=p.id
    left join public.project_financials f on f.project_id=p.id
    left join lateral (
      select state from public.operations_updates where kind='project' and item_id=p.id order by id desc limit 1
    ) ops on true
    where public.finance_can_work(rights,actor,o.assigned_to)
      and case queue when 'mine' then o.assigned_to=actor
        when 'all' then true
        when 'unassigned' then o.assigned_to is null
        when 'handoff' then ops.state='awaiting_finance'
        when 'payouts' then exists(select from public.finance_payout_requests x where x.project_id=p.id and x.status in ('submitted','approved'))
        when 'reconcile' then exists(
          select from public.payments pay left join public.finance_payment_checks c on c.payment_id=pay.id
          where pay.project_id=p.id and pay.status in ('paid','refunded')
            and (c.payment_id is null or (c.amount,c.refunded_amount,c.payment_status) is distinct from (pay.amount,pay.refunded_amount,pay.status))
        ) else false end
    order by p.created_at desc,p.id offset greatest(page_offset,0) limit 31
  )
  select coalesce(jsonb_agg(to_jsonb(items) order by created_at desc,id),'[]'::jsonb) from items
$$;

create function public.finance_workspace_detail(actor uuid,target uuid,ledger_offset integer) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'id',p.id,'title',r.project_title,'status',p.status,'assigned_to',o.assigned_to,
    'total_received',f.total_received,'vendor_paid',f.vendor_paid,
    'pending_customer_balance',f.pending_customer_balance,'pending_vendor_payout',f.pending_vendor_payout,
    'handoff',(select case when state='awaiting_finance' then note end from public.operations_updates
      where kind='project' and item_id=p.id order by id desc limit 1),
    'feedback',(select description from public.activity_logs where entity_type='project' and entity_id=p.id
      and action='finance_coordination' order by created_at desc,id desc limit 1),
    'ledger',coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id) from (
        select pay.id,pay.payment_type,pay.payment_direction,pay.status,pay.amount,pay.refunded_amount,pay.payment_method,pay.created_at,
          pay.reference_number,pay.razorpay_payment_id,
          case when (c.amount,c.refunded_amount,c.payment_status) is not distinct from (pay.amount,pay.refunded_amount,pay.status)
            then c.evidence_ref end as evidence_ref
        from public.payments pay left join public.finance_payment_checks c on c.payment_id=pay.id where pay.project_id=p.id
        order by pay.created_at desc,pay.id offset greatest(ledger_offset,0) limit 31
      ) x
    ),'[]'::jsonb),
    'releases',coalesce((
      select jsonb_agg(to_jsonb(x) order by x.gate,x.id) from (
        select q.id,q.gate,greatest(0,q.payout_limit
          - coalesce((select sum(pay.amount) from public.payments pay where pay.project_id=p.id and pay.release_reference=q.id::text and pay.status='paid'),0)
          - coalesce((select sum(req.amount) from public.finance_payout_requests req where req.release_id=q.id and req.status='approved'),0)
        ) as available
        from public.qc_inspections q where q.project_id=p.id and q.passed and q.payout_limit>0
      ) x
    ),'[]'::jsonb),
    'requests',coalesce((
      select jsonb_agg(to_jsonb(x) order by x.open desc,x.prepared_at desc,x.id) from (
        select req.id,req.release_id,req.amount,req.status,req.prepared_by,req.preparation_note,req.prepared_at,
          req.review_note,req.payment_id,req.status in ('submitted','approved') as open,
          maker.name as preparer,checker.name as reviewer
        from public.finance_payout_requests req
        join public.admins maker on maker.id=req.prepared_by
        left join public.admins checker on checker.id=req.reviewed_by
        where req.project_id=p.id
        order by (req.status in ('submitted','approved')) desc,req.prepared_at desc,req.id limit 50
      ) x
    ),'[]'::jsonb)
  )
  from public.projects p join public.marketplace_requests r on r.id=p.request_id
  left join public.finance_owners o on o.project_id=p.id
  left join public.project_financials f on f.project_id=p.id
  where p.id=target and public.finance_can_work(public.staff_access(actor),actor,o.assigned_to)
$$;

create function public.finance_workspace_roster(actor uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  with access as (select public.staff_access(actor) as rights)
  select case when rights->>'master'='true' or rights->'departments'->>'finance'='lead' then coalesce(
    (select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name) order by a.name,a.id)
      from public.staff_departments d join public.admins a on a.id=d.admin_id
      where d.department='finance' and public.is_active_staff(a.id)),'[]'::jsonb)
    else null end from access
$$;

create function public.finance_release_fits(pid uuid,qid uuid,proposed numeric,excluding uuid) returns boolean
language plpgsql set search_path='' as $$
declare cap numeric; payable numeric; approved numeric;
begin
  select q.payout_limit into cap from public.qc_inspections q
  where q.id=qid and q.project_id=pid and q.passed;
  if not found or proposed is null or proposed<=0 or proposed<>round(proposed,2) then return false; end if;
  select coalesce(sum(amount),0) into approved from public.finance_payout_requests
    where project_id=pid and status='approved' and id is distinct from excluding;
  payable:=(public.refresh_project_finance(pid)).pending_vendor_payout;
  return proposed+approved<=payable and proposed+
    (select coalesce(sum(amount),0) from public.payments where project_id=pid and release_reference=qid::text and status='paid')+
    (select coalesce(sum(amount),0) from public.finance_payout_requests
      where release_id=qid and status='approved' and id is distinct from excluding)<=cap;
end;
$$;

create function public.finance_workspace_change(actor uuid,target uuid,action text,related uuid,
  amount numeric,ref text,note text) returns boolean
language plpgsql security definer set search_path='' as $$
declare rights jsonb; lead boolean; owner uuid; project public.projects; payment public.payments;
  req public.finance_payout_requests; event_note text;
begin
  rights:=public.staff_access(actor);
  lead:=coalesce(rights->>'master'='true' or rights->'departments'->>'finance'='lead',false);
  if not(lead or coalesce(rights->'departments'->>'finance'='staff',false)) then return false; end if;
  ref:=upper(btrim(coalesce(ref,''))); note:=btrim(coalesce(note,''));
  if action='record' then
    if not lead or length(ref) not between 3 and 120 then return false; end if;
    -- Match the existing ledger lock order for bank reference then project.
    perform pg_advisory_xact_lock(hashtextextended(ref,0));
  end if;
  select * into project from public.projects where id=target for update;
  if not found then return false; end if;
  select assigned_to into owner from public.finance_owners where project_id=target;
  if not public.finance_can_work(rights,actor,owner) then return false; end if;

  if action='assign' then
    if not lead or (related is not null and not coalesce(public.staff_access(related)->'departments'->>'finance' in ('lead','staff'),false))
    then return false; end if;
    if owner is not distinct from related then return true; end if;
    if related is null then delete from public.finance_owners where project_id=target;
    else insert into public.finance_owners(project_id,assigned_to) values(target,related)
      on conflict(project_id) do update set assigned_to=excluded.assigned_to; end if;
    event_note:='Changed the Finance owner.';
  elsif action='followup' then
    if length(note) not between 1 and 1000 then return false; end if;
    event_note:=note;
  elsif action='reconcile' then
    if length(ref) not between 3 and 120 then return false; end if;
    select * into payment from public.payments where id=related and project_id=target and status in ('paid','refunded');
    if not found then return false; end if;
    insert into public.finance_payment_checks(payment_id,evidence_ref,checked_by,amount,refunded_amount,payment_status)
      values(payment.id,ref,actor,payment.amount,payment.refunded_amount,payment.status)
    on conflict(payment_id) do update set evidence_ref=excluded.evidence_ref,checked_by=excluded.checked_by,
      amount=excluded.amount,refunded_amount=excluded.refunded_amount,payment_status=excluded.payment_status,checked_at=now();
    event_note:='Matched a ledger entry to payment evidence.';
  elsif action='submit' then
    if project.status='cancelled' or length(note) not between 1 and 1000
      or (select count(*) from public.finance_payout_requests x where x.project_id=target and x.status in ('submitted','approved'))>=50
      or not public.cleared_workshop(project.vendor_id) or not public.finance_release_fits(target,related,amount,null)
    then return false; end if;
    insert into public.finance_payout_requests(project_id,release_id,amount,preparation_note,prepared_by)
      values(target,related,amount,note,actor) on conflict do nothing;
    if not found then return false; end if;
    event_note:='Submitted a workshop payout for review.';
  elsif action in ('approve','reject','withdraw','record') then
    if not lead then return false; end if;
    select * into req from public.finance_payout_requests where id=related and project_id=target for update;
    if not found or req.prepared_by=actor then return false; end if;
    if action='record' then
      if req.status='recorded' then
        return exists(select from public.payments where id=req.payment_id and upper(btrim(reference_number))=ref);
      end if;
      if req.status<>'approved' or project.status='cancelled' then return false; end if;
      if exists(select from public.payments where payment_direction='platform_to_vendor' and upper(btrim(reference_number))=ref)
        or not public.finance_release_fits(target,req.release_id,req.amount,req.id) then return false; end if;
      payment:=public.record_payout(target,project.vendor_id,req.amount,ref,req.release_id::text,actor);
      update public.finance_payout_requests set status='recorded',payment_id=payment.id,recorded_at=now() where id=req.id;
      event_note:='Recorded a completed bank transfer against the approved request.';
    else
      if req.status<>(case when action='withdraw' then 'approved' else 'submitted' end)
        or length(note) not between 1 and 1000 then return false; end if;
      if action='approve' and (project.status='cancelled' or not public.cleared_workshop(project.vendor_id)
        or not public.finance_release_fits(target,req.release_id,req.amount,req.id)) then return false; end if;
      update public.finance_payout_requests set status=case action when 'approve' then 'approved' else 'rejected' end,
        reviewed_by=actor,reviewed_at=now(),review_note=note where id=req.id;
      event_note:=case action when 'approve' then 'Approved the payout request for bank processing.'
        when 'withdraw' then 'Withdrew the payout approval before transfer.' else 'Rejected the payout request.' end;
    end if;
  else return false;
  end if;
  insert into public.activity_logs(actor_role,actor_id,entity_type,entity_id,action,description,metadata)
  values('admin',actor,'project',target,case action when 'followup' then 'finance_coordination' else 'finance_'||action end,
    event_note,jsonb_build_object('related_id',related,'review_note',
      case when action in ('approve','reject','withdraw') then note end));
  return true;
end;
$$;

create function public.finance_feedback_for_operations(actor uuid,target uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select (select jsonb_build_object('note',description,'created_at',created_at)
    from public.activity_logs where entity_type='project' and entity_id=p.id and action='finance_coordination'
    order by created_at desc,id desc limit 1)
  from public.projects p left join public.operations_owners o on o.kind='project' and o.item_id=p.id
  where p.id=target and p.status in ('awarded','in_progress','on_hold')
    and public.operations_can_work(public.staff_access(actor),actor,o.assigned_to)
$$;

revoke all on function public.finance_can_work(jsonb,uuid,uuid),public.finance_workspace_queue(uuid,text,integer),
  public.finance_workspace_detail(uuid,uuid,integer),public.finance_workspace_roster(uuid),public.finance_release_fits(uuid,uuid,numeric,uuid),
  public.finance_workspace_change(uuid,uuid,text,uuid,numeric,text,text),public.finance_feedback_for_operations(uuid,uuid)
  from public,anon,authenticated;
grant execute on function public.finance_workspace_queue(uuid,text,integer),public.finance_workspace_detail(uuid,uuid,integer),
  public.finance_workspace_roster(uuid),public.finance_workspace_change(uuid,uuid,text,uuid,numeric,text,text),
  public.finance_feedback_for_operations(uuid,uuid) to service_role;

commit;
