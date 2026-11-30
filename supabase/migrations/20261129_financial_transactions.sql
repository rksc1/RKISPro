begin;
alter table public.marketplace_requests drop constraint if exists marketplace_requests_status_check;
alter table public.marketplace_requests add constraint marketplace_requests_status_check
  check(status in ('Pending','Approved','Rejected','Distributed','quotes_ready','awarded'));
alter table public.vendor_quotes add column if not exists buyer_amount numeric;
alter table public.payments add column if not exists refunded_amount numeric not null default 0;
alter table public.payments add column if not exists release_reference text;
create unique index if not exists payments_gateway_order_unique on public.payments(razorpay_order_id) where razorpay_order_id is not null;
create unique index if not exists payments_gateway_payment_unique on public.payments(razorpay_payment_id) where razorpay_payment_id is not null;
create table if not exists public.gateway_events (
  event_key text primary key, payload jsonb not null, result text not null default 'unmatched',
  transport_id text, received_at timestamptz not null default now()
);
alter table public.gateway_events enable row level security;
revoke all on public.gateway_events from public, anon, authenticated;
grant select,insert,update on public.gateway_events to service_role;

create table if not exists public.project_costs (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id),
 category text not null check(category in ('qa','freight','payment_fee','scrap','other')),
 reference text not null check(length(trim(reference))>0), amount numeric not null check(amount>0 and amount=round(amount,2)),
 recorded_by uuid not null references public.admins(id), created_at timestamptz not null default now(),
 unique(project_id,category,reference)
);
alter table public.project_costs enable row level security;
revoke all on public.project_costs from public,anon,authenticated;
grant select,insert on public.project_costs to service_role;

create or replace function public.record_project_cost(pid uuid,kind text,ref text,amt numeric,aid uuid)
returns uuid language plpgsql set search_path=public as $$
declare c project_costs;
begin
 ref:=upper(trim(ref));
 insert into project_costs(project_id,category,reference,amount,recorded_by) values(pid,kind,ref,amt,aid) on conflict do nothing;
 select * into strict c from project_costs where project_id=pid and category=kind and reference=ref;
 if c.amount<>amt then raise exception 'Cost reference already used for a different amount'; end if;
 return c.id;
end $$;
create or replace function public.project_direct_cost(pid uuid) returns numeric language sql stable set search_path=public as $$
 select coalesce(sum(amount),0) from project_costs where project_id=pid
$$;

create or replace function public.refresh_project_finance(pid uuid) returns public.project_financials
language plpgsql set search_path=public as $$
declare p projects; f project_financials; receipts numeric; advances numeric; paid numeric;
begin
 select * into strict p from projects where id=pid for update;
 select coalesce(sum(amount-refunded_amount) filter(where payment_direction in ('customer_to_platform','customer_to_vendor')
     and payment_type in ('advance','milestone','final')),0),
   coalesce(sum(amount-refunded_amount) filter(where payment_type='advance' and payment_direction <> 'platform_to_vendor'),0),
   coalesce(sum(amount-refunded_amount) filter(where payment_direction in ('platform_to_vendor','customer_to_vendor') and payment_type <> 'refund'),0)
 into receipts,advances,paid from payments where project_id=pid and status='paid';
 insert into project_financials(project_id,project_value,commission_percentage,commission_amount,advance_received,total_received,vendor_paid,
 pending_customer_balance,pending_vendor_payout,profit_amount)
 values(pid,p.project_value,p.commission_percentage,p.commission_amount,advances,receipts,paid,
 greatest(0,p.project_value-receipts),greatest(0,p.project_value-p.commission_amount-paid),
 round(least(receipts,p.project_value)*p.commission_amount/nullif(p.project_value,0),2))
 on conflict(project_id) do update set project_value=excluded.project_value,commission_percentage=excluded.commission_percentage,
 commission_amount=excluded.commission_amount,advance_received=excluded.advance_received,total_received=excluded.total_received,
 vendor_paid=excluded.vendor_paid,pending_customer_balance=excluded.pending_customer_balance,pending_vendor_payout=excluded.pending_vendor_payout,
 profit_amount=excluded.profit_amount,updated_at=now() returning * into f;
 return f;
end $$;

create or replace function public.check_payment_entry() returns trigger language plpgsql set search_path=public as $$
declare p projects; committed numeric; owed numeric;
begin
 select * into strict p from projects where id=new.project_id for update;
 if tg_op='UPDATE' and (old.status='refunded' and new.status<>'refunded'
   or old.status='paid' and new.status not in ('paid','refunded')) then
   raise exception 'Use a refund to reverse a posted receipt';
 end if;
 if tg_op='UPDATE' and old.status='paid' and old.reference_number is not null and new.reference_number is distinct from old.reference_number then
   raise exception 'Posted bank reference is immutable'; end if;
 if new.vendor_id<>p.vendor_id or new.customer_id<>p.customer_id or new.amount<>round(new.amount,2) then
   raise exception 'Invalid project parties or amount precision'; end if;
 if new.payment_direction='platform_to_vendor' and new.status='paid' and (tg_op='INSERT' or old.status<>'paid') then
   if nullif(trim(new.reference_number),'') is null or nullif(trim(new.release_reference),'') is null then
     raise exception 'Bank reference and signed release reference required'; end if;
   select (refresh_project_finance(p.id)).pending_vendor_payout into owed;
   if new.amount>owed then raise exception 'Payout exceeds workshop balance'; end if;
 end if;
 if new.created_by_role='admin' and new.payment_direction in ('customer_to_platform','customer_to_vendor') and
   new.payment_type in ('advance','milestone','final') and new.status='paid' and (tg_op='INSERT' or old.status<>'paid') then
   if new.amount>(refresh_project_finance(p.id)).pending_customer_balance then raise exception 'Receipt exceeds outstanding amount'; end if;
   if new.payment_direction='customer_to_vendor' and new.amount>(refresh_project_finance(p.id)).pending_vendor_payout then raise exception 'Direct payment exceeds payable'; end if;
 end if;
 if tg_op='INSERT' and new.payment_method='razorpay' and new.status='pending' then
   update payments set status='failed',failure_reason='Order preparation expired' where project_id=p.id and payment_method='razorpay' and status='pending' and razorpay_order_id is null and created_at < now()-interval '15 minutes';
   select coalesce(sum(amount),0) into committed from payments where project_id=p.id and payment_method='razorpay' and status='pending';
   if new.amount+committed>(refresh_project_finance(p.id)).pending_customer_balance or p.status='cancelled' then
     raise exception 'Amount unavailable for checkout'; end if;
   if exists(select from payments where project_id=p.id and payment_method='razorpay' and payment_type=new.payment_type and status='pending') then
     raise exception 'Checkout already pending'; end if;
 end if;
 return new;
end $$;
create or replace function public.post_payment_entry() returns trigger language plpgsql set search_path=public as $$
begin perform refresh_project_finance(coalesce(new.project_id,old.project_id)); return null; end $$;
drop trigger if exists validate_payment on public.payments;
create trigger validate_payment before insert or update on public.payments for each row execute function public.check_payment_entry();
drop trigger if exists post_payment on public.payments;
create trigger post_payment after insert or update or delete on public.payments for each row execute function public.post_payment_entry();

create or replace function public.review_quote(qid uuid, decision text, reviewer uuid, note text, ready boolean, spread numeric)
returns public.vendor_quotes language plpgsql set search_path=public as $$
declare q vendor_quotes; r marketplace_requests;
begin
 select r0.* into strict r from marketplace_requests r0 join vendor_quotes q0 on q0.request_id=r0.id where q0.id=qid for update of r0;
 if r.status in ('awarded','Rejected') or decision not in ('approved','rejected') or spread not between 10 and 12 or spread is null then raise exception 'Invalid quote review'; end if;
 update vendor_quotes set status=decision,admin_notes=note,reviewed_at=now(),reviewed_by=reviewer,updated_at=now(),
 buyer_amount=case when decision='approved' then round(amount/(1-spread/100),2) end where id=qid returning * into strict q;
 if ready and decision='approved' then update marketplace_requests set status='quotes_ready' where id=r.id; end if;
 return q;
end $$;

create or replace function public.award_quote(cid uuid,rid uuid,qid uuid,expected numeric) returns public.projects
language plpgsql set search_path=public as $$
declare q vendor_quotes; p projects; r marketplace_requests;
begin
 select * into strict r from marketplace_requests where id=rid and customer_id=cid for update;
 select * into p from projects where request_id=rid;
 if found then
   if p.quote_id=qid then return p; end if;
   raise exception 'RFQ already awarded';
 end if;
 if r.status<>'quotes_ready' then raise exception 'RFQ is not ready for award'; end if;
 select * into strict q from vendor_quotes where id=qid and request_id=rid and status='approved' for update;
 if q.buyer_amount is distinct from expected then raise exception 'Buyer price changed. Review the current quotation'; end if;
 if q.buyer_amount is null then raise exception 'Quote requires commercial review'; end if;
 perform 1 from vendors where id=q.vendor_id and status='Approved' and not is_suspended for share;
 if not found then raise exception 'Workshop unavailable'; end if;
 insert into projects(request_id,customer_id,vendor_id,quote_id,project_value,commission_percentage,commission_amount)
 values(rid,cid,q.vendor_id,qid,q.buyer_amount,round(100*(q.buyer_amount-q.amount)/q.buyer_amount,4),q.buyer_amount-q.amount)
 returning * into p;
 update vendor_quotes set status=case when id=qid then 'selected' else 'not_selected' end,updated_at=now() where request_id=rid and status='approved';
 update marketplace_requests set status='awarded' where id=rid;
 update vendor_notifications set status='awarded' where vendor_id=q.vendor_id and request_id=rid;
 perform refresh_project_finance(p.id);
 insert into notifications(user_role,user_id,title,message,type,link) values('vendor',p.vendor_id,'Project awarded','Your quotation was selected.','success','/vendor/projects/'||p.id);
 insert into notifications(user_role,user_id,title,message,type,link) select 'admin',id,'Project awarded','A buyer selected a workshop quotation.','success','/admin/projects/'||p.id from admins;
 insert into activity_logs(actor_role,actor_id,entity_type,entity_id,action,description) values('customer',cid,'project',p.id,'awarded','Buyer selected approved quotation.');
 return p;
end $$;

create or replace function public.record_receipt(pid uuid,kind text,direction text,amt numeric,state text,method text,ref text,memo text,aid uuid)
returns public.payments language plpgsql set search_path=public as $$
declare p projects; pay payments;
begin
 ref:=upper(trim(ref));
 if nullif(ref,'') is null or lower(trim(method))='razorpay' or direction not in ('customer_to_platform','customer_to_vendor')
   or kind not in ('advance','milestone','final') or state not in ('paid','pending','failed') then raise exception 'Invalid manual receipt'; end if;
 select * into strict p from projects where id=pid for update;
 select * into pay from payments where project_id=pid and upper(trim(reference_number))=ref and payment_direction=direction;
 if found then
   if pay.amount=amt and pay.payment_type=kind and pay.status=state then return pay; end if;
   raise exception 'Receipt reference already used'; end if;
 insert into payments(project_id,customer_id,vendor_id,payment_type,payment_direction,amount,status,payment_method,reference_number,notes,created_by_role,created_by_id,paid_at)
 values(pid,p.customer_id,p.vendor_id,kind,direction,amt,state,method,ref,memo,'admin',aid,case when state='paid' then now() end) returning * into pay;
 return pay;
end $$;

create or replace function public.record_payout(pid uuid,vid uuid,amt numeric,bank_ref text,release_ref text,aid uuid)
returns public.payments language plpgsql set search_path=public as $$
declare pay payments; p projects;
begin
 bank_ref:=upper(trim(bank_ref));
 perform pg_advisory_xact_lock(hashtextextended(bank_ref,0));
 select * into strict p from projects where id=pid and vendor_id=vid for update;
 select * into pay from payments where payment_direction='platform_to_vendor' and upper(trim(reference_number))=bank_ref;
 if found then
   if pay.project_id=pid and pay.amount=amt and pay.status='paid' and pay.release_reference=trim(release_ref) then return pay; end if;
   raise exception 'Bank reference already recorded'; end if;
 insert into payments(project_id,customer_id,vendor_id,amount,payment_type,payment_direction,status,payment_method,reference_number,release_reference,
 created_by_role,created_by_id,paid_at) values(pid,p.customer_id,vid,amt,'final','platform_to_vendor','paid','wire_transfer',bank_ref,trim(release_ref),'admin',aid,now())
 returning * into pay;
 return pay;
end $$;

create or replace function public.apply_gateway_event(event_id text, body jsonb) returns text
language plpgsql set search_path=public as $$
declare delivery_id text:=event_id; kind text:=body->>'event'; entity jsonb; pay payments; prior gateway_events; amt numeric; outcome text:='unmatched';
begin
 if kind not in ('payment.captured','payment.failed','refund.processed') then return 'ignored'; end if;
 entity:=case when kind='refund.processed' then body#>'{payload,refund,entity}' else body#>'{payload,payment,entity}' end;
 -- Provider entity + transition also deduplicates a delivery with a different transport ID.
 event_id:=kind||':'||(entity->>'id');
 insert into gateway_events(event_key,payload,transport_id) values(event_id,body,delivery_id) on conflict do nothing;
 select * into strict prior from gateway_events where event_key=event_id for update;
 if prior.result='applied' then return 'applied'; end if;
 if kind='refund.processed' then
   select * into pay from payments where razorpay_payment_id=entity->>'payment_id' and status='paid' for update;
 else
   select * into pay from payments where razorpay_order_id=entity->>'order_id' and payment_method='razorpay' for update;
 end if;
 if found then
   amt:=(entity->>'amount')::numeric/100;
   if entity->>'currency' is distinct from 'INR' or amt is null or amt<=0 then outcome:='mismatch';
   elsif kind='refund.processed' and pay.refunded_amount+amt<=pay.amount then
     update payments set refunded_amount=refunded_amount+amt, status=case when refunded_amount+amt=amount then 'refunded' else 'paid' end where id=pay.id;
     outcome:='applied';
   elsif kind='payment.captured' and amt=pay.amount and entity->>'status'='captured' and
     (pay.status in ('pending','failed') or pay.razorpay_payment_id=entity->>'id') then
     if pay.status in ('pending','failed') then update payments set status='paid',paid_at=now(),razorpay_status='captured',
       razorpay_payment_id=entity->>'id',failure_reason=null,updated_at=now() where id=pay.id;
       insert into notifications(user_role,user_id,title,message,type,link) values('customer',pay.customer_id,'Payment captured','Your payment was credited to the project.','success','/customer/projects/'||pay.project_id||'/payments');
       insert into activity_logs(actor_role,actor_id,entity_type,entity_id,action,description) values('customer',pay.customer_id,'project',pay.project_id,'payment_captured','Gateway confirmed receipt.');
     end if;
     outcome:='applied';
   elsif kind='payment.failed' and amt=pay.amount then
     -- A failed attempt need not close the provider order. Keep it available to retry.
     update payments set failure_reason=entity->>'error_description' where id=pay.id and status='pending';
     outcome:='applied';
   else outcome:='mismatch'; end if;
 end if;
 update gateway_events set result=outcome where event_key=event_id;
 return outcome;
end $$;

do $$ declare sig regprocedure; pid uuid; begin
 foreach sig in array array['public.record_receipt(uuid,text,text,numeric,text,text,text,text,uuid)'::regprocedure,'public.record_project_cost(uuid,text,text,numeric,uuid)'::regprocedure,'public.project_direct_cost(uuid)'::regprocedure,'public.refresh_project_finance(uuid)'::regprocedure,'public.review_quote(uuid,text,uuid,text,boolean,numeric)'::regprocedure,
 'public.award_quote(uuid,uuid,uuid,numeric)'::regprocedure,'public.record_payout(uuid,uuid,numeric,text,text,uuid)'::regprocedure,
 'public.apply_gateway_event(text,jsonb)'::regprocedure] loop
 execute format('revoke all on function %s from public,anon,authenticated',sig);
 execute format('grant execute on function %s to service_role',sig);
 end loop;
 for pid in select id from public.projects order by id loop perform public.refresh_project_finance(pid); end loop;
end $$;
commit;
