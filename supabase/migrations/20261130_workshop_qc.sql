begin;
create table public.workshop_clearances (
 vendor_id uuid primary key references public.vendors, reviewer uuid not null references public.admins,
 dossier text not null check(length(trim(dossier))>0), tolerance_mm numeric not null check(tolerance_mm>0),
 independent boolean not null, reviewed_at timestamptz not null default now()
);
alter table public.marketplace_requests add column minimum_badge text check(minimum_badge in ('iron','bronze','silver','gold')),
 add column tolerance_mm numeric check(tolerance_mm>0);
create table public.qc_inspectors (
 profile_id uuid primary key references auth.users, name text not null, partner_pan text not null check(length(trim(partner_pan))=10), active boolean not null default true
);
create table public.qc_assignments (
 project_id uuid primary key references public.projects, inspector uuid not null references public.qc_inspectors
);
create table public.qc_inspections (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects,
 inspector uuid not null references public.qc_inspectors, gate integer not null check(gate between 0 and 3),
 payout_limit numeric not null check(payout_limit>=0 and payout_limit=round(payout_limit,2)), passed boolean not null, evidence text not null check(length(trim(evidence))>0), inspected_at timestamptz not null default now()
);
create index qc_history on public.qc_inspections(project_id,gate,inspected_at desc);
do $$ declare t text; begin foreach t in array array['workshop_clearances','qc_inspectors','qc_assignments','qc_inspections'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on public.%I to service_role',t);
end loop; end $$;

create function public.inspector_jobs() returns table(project_id uuid,title text,next_gate integer,last_evidence text,release_id uuid)
language sql stable security definer set search_path='' as $$
 select p.id,r.project_title,coalesce((select max(i.gate)+1 from public.qc_inspections i where i.project_id=p.id and i.passed and i.gate>0),1),
 (select i.evidence from public.qc_inspections i where i.project_id=p.id order by i.inspected_at desc limit 1),
 (select i.id from public.qc_inspections i where i.project_id=p.id and i.passed order by i.inspected_at desc limit 1)
 from public.qc_assignments a join public.qc_inspectors q on q.profile_id=a.inspector join public.projects p on p.id=a.project_id
 join public.marketplace_requests r on r.id=p.request_id where q.active and q.profile_id=auth.uid() and p.status not in ('completed','cancelled')
$$;
create function public.inspect_job(pid uuid,g integer,ok boolean,proof text,cap numeric) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; begin
 perform 1 from public.projects p join public.qc_assignments a on a.project_id=p.id join public.qc_inspectors q on q.profile_id=a.inspector
 where p.id=pid and q.profile_id=auth.uid() and q.active and p.status not in ('completed','cancelled') for update of p,a,q;
 if not found then raise exception 'Active inspection assignment required'; end if;
 if exists(select from public.qc_inspections where project_id=pid and gate=g and passed) or
 (g>1 and not exists(select from public.qc_inspections where project_id=pid and gate=g-1 and passed)) then raise exception 'Check inspection sequence'; end if;
 insert into public.qc_inspections(project_id,inspector,gate,passed,evidence,payout_limit) values(pid,auth.uid(),g,ok,proof,case when ok then cap else 0 end) returning id into result;
 return result;
end $$;
revoke all on function public.inspector_jobs(),public.inspect_job(uuid,integer,boolean,text,numeric) from public,anon;
grant execute on function public.inspector_jobs(),public.inspect_job(uuid,integer,boolean,text,numeric) to authenticated;

create function public.cleared_workshop(vid uuid) returns boolean language sql set search_path=public as $$
 select exists(select from vendors v join workshop_clearances c on c.vendor_id=v.id
 where v.id=vid and v.status='Approved' and not v.is_suspended and c.independent and length(trim(v.gst_number))>0
 and length(trim(v.pan_number))>0 and v.agreement_accepted and v.verified_badge in ('iron','bronze','silver','gold')
 and exists(select from vendor_audits a where a.vendor_id=v.id and a.badge_awarded=v.verified_badge)
 and not exists(select from qc_inspectors q where upper(trim(q.partner_pan))=upper(trim(v.pan_number)) or q.profile_id=v.profile_id)
 and regexp_replace(lower(v.company_name),'[^a-z]','','g') not in ('marksengineeringco','marksengineeringandco','marksengineeringcompany')
 for share of v,c)
$$;
create function public.require_workshop_fit() returns trigger language plpgsql set search_path=public as $$
declare levels text[]:=array['iron','bronze','silver','gold']; begin
 perform 1 from vendors v join workshop_clearances c on c.vendor_id=v.id join marketplace_requests r on r.id=new.request_id
 where v.id=new.vendor_id and cleared_workshop(v.id) and c.tolerance_mm<=r.tolerance_mm
 and array_position(levels,v.verified_badge)>=array_position(levels,r.minimum_badge) for share of v,c,r;
 if not found then raise exception 'Verify workshop KYC, independence, audit, and RFQ tolerance before routing'; end if;
 return new;
end $$;
create trigger eligibility before insert on public.vendor_notifications for each row execute function public.require_workshop_fit();
create trigger eligibility before insert on public.vendor_quotes for each row execute function public.require_workshop_fit();
create trigger eligibility before insert on public.projects for each row execute function public.require_workshop_fit();
create function public.apply_shop_audit() returns trigger language plpgsql set search_path=public as $$
begin update vendors set verified_badge=new.badge_awarded,audit_score=new.total_score,bare_min_score=new.bare_min_score,
 enterprise_score=new.enterprise_score,audited_at=new.audit_date,auditor_name=new.auditor_name,audit_notes=new.notes,
 status=case when new.badge_awarded='none' and status='Approved' then 'Pending' else status end,
 verification_status=case when new.badge_awarded='none' then 'pending' else verification_status end where id=new.vendor_id;
 return new; end $$;
create trigger update_shop after insert on public.vendor_audits for each row execute function public.apply_shop_audit();
create function public.require_dispatch_release() returns trigger language plpgsql set search_path=public as $$
begin if ((new.status='completed' and old.status<>'completed') or (new.actual_delivery_date is distinct from old.actual_delivery_date and new.actual_delivery_date is not null))
 and not exists(select from qc_inspections where project_id=new.id and gate=3 and passed) then raise exception 'Final dimensional release required'; end if;
 return new; end $$;
create trigger dispatch_release before update on public.projects for each row execute function public.require_dispatch_release();
create function public.require_booking_clearance() returns trigger language plpgsql set search_path=public as $$
begin
 if new.assigned_vendor_id is not null and not cleared_workshop(new.assigned_vendor_id) then raise exception 'Verified workshop clearance required'; end if;
 return new;
end $$;
create trigger booking_clearance before insert or update of assigned_vendor_id on quick_bookings for each row execute function require_booking_clearance();
create function public.require_payout_release() returns trigger language plpgsql set search_path=public as $$
begin if new.payment_direction in ('platform_to_vendor','customer_to_vendor') and new.status='paid' and (tg_op='INSERT' or old.status<>'paid')
 then
 perform 1 from projects where id=new.project_id and vendor_id=new.vendor_id and cleared_workshop(vendor_id) for update;
 if not found then raise exception 'Verified project workshop required'; end if;
 if not exists(select from qc_inspections i where i.project_id=new.project_id and i.id::text=new.release_reference and i.passed and i.payout_limit >= new.amount + coalesce((select sum(p.amount) from payments p where p.project_id=new.project_id and p.release_reference=new.release_reference and p.status='paid' and p.id<>new.id),0)) then raise exception 'Verified project release ID required'; end if;
 end if;
 return new; end $$;
create trigger payout_release before insert or update on public.payments for each row execute function public.require_payout_release();

create function public.qc_setup(kind text,target uuid,actor uuid,details jsonb) returns void language plpgsql set search_path=public as $$
begin
 if not exists(select from admins where id=actor and auth_user_id is not null) then raise exception 'Admin required'; end if;
 case kind
 when 'workshop' then
 insert into workshop_clearances values(target,actor,details->>'reference',(details->>'tolerance')::numeric,(details->>'independent')::boolean,now())
 on conflict(vendor_id) do update set reviewer=actor,dossier=excluded.dossier,tolerance_mm=excluded.tolerance_mm,independent=excluded.independent,reviewed_at=now();
 when 'requirements' then
 update marketplace_requests set minimum_badge=details->>'badge',tolerance_mm=(details->>'tolerance')::numeric where id=target and status<>'awarded';
 if not found then raise exception 'RFQ unavailable'; end if;
 when 'assign' then
 insert into qc_assignments select target,q.profile_id from qc_inspectors q join profiles f on f.id=q.profile_id where q.active and lower(f.email)=lower(trim(details->>'email'))
 on conflict(project_id) do update set inspector=excluded.inspector;
 if not found then raise exception 'Inspector unavailable'; end if;
 else raise exception 'Unknown operation'; end case;
end $$;
revoke all on function public.qc_setup(text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.qc_setup(text,uuid,uuid,jsonb) to service_role;
create function public.qc_register(pid uuid) returns table(gate integer,passed boolean,evidence text,release_id uuid,payout_limit numeric)
language sql stable set search_path=public as $$select i.gate,i.passed,i.evidence,i.id,i.payout_limit from qc_inspections i where i.project_id=pid order by inspected_at desc$$;
revoke all on function public.qc_register(uuid) from public,anon,authenticated;
grant execute on function public.qc_register(uuid) to service_role;
create function public.is_qc_identity(pid uuid) returns boolean language sql stable set search_path=public as $$select exists(select from qc_inspectors where profile_id=pid)$$;
revoke all on function public.is_qc_identity(uuid),public.cleared_workshop(uuid) from public,anon,authenticated;
grant execute on function public.is_qc_identity(uuid),public.cleared_workshop(uuid) to service_role;
commit;
