import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { WorkQueueRow, WorkSummary, WorkspaceNotice, WorkspaceStatus, workspaceOwner } from "@/components/ui/WorkspaceQueue";
import { getStaffFromCookie } from "@/lib/auth";
import { staffWorkspaceLinks } from "@/lib/auth/staff-access";
import { getSupabase } from "@/lib/db";

const queues = { mine: "My work", all: "All projects", unassigned: "Unassigned", handoff: "From Operations",
  reconcile: "Reconcile ledger", payouts: "Payout review" } as const;
type Queue = keyof typeof queues;
type Item = { id: string; title: string; status: string; assigned_to: string | null; operations_request: boolean;
  pending_customer_balance: number | null; pending_vendor_payout: number | null };
type Payment = { id: string; payment_type: string; payment_direction: string; status: string; amount: number;
  refunded_amount: number; payment_method: string | null; reference_number: string | null; razorpay_payment_id: string | null;
  evidence_ref: string | null; created_at: string };
type Payout = { id: string; release_id: string; amount: number; status: "submitted" | "approved" | "rejected" | "recorded";
  prepared_by: string; preparer: string; reviewer: string | null; preparation_note: string; review_note: string | null };
type Detail = Item & {
  total_received: number | null; vendor_paid: number | null; handoff: string | null; feedback: string | null;
  ledger: Payment[]; requests: Payout[]; releases: { id: string; gate: number; available: number }[];
};
type Member = { id: string; name: string };
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const selectors = "ui-control w-full";
const payoutStatus = { submitted: "Awaiting approval", approved: "Approved for bank processing", rejected: "Closed without recording", recorded: "Transfer recorded" };
const payoutTones = { submitted: "attention", approved: "attention", rejected: "blocked", recorded: "complete" } as const;
const directions: Record<string,string> = { customer_to_platform: "Buyer receipt", platform_to_vendor: "Workshop payout", customer_to_vendor: "Direct buyer payment" };
const rupees = (value: number | null) => value === null ? "—" : Number(value).toLocaleString("en-IN",{ style:"currency",currency:"INR" });
const words = (value: string) => value.replaceAll("_"," ");
const indianDate = (value: string) => new Date(value).toLocaleDateString("en-IN",{ timeZone:"Asia/Kolkata" });

function queueOf(value: unknown): Queue {
  return typeof value === "string" && Object.hasOwn(queues,value) ? value as Queue : "mine";
}

function listPage(value: unknown) {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}

async function updateFinance(form: FormData) {
  "use server";
  const staff = await getStaffFromCookie();
  if (!staff || (!staff.access.master && !staff.access.departments.finance)) redirect("/admin/staff");
  const target = String(form.get("target") ?? "");
  if (!uuid.test(target)) redirect("/admin/finance/workspace");
  const action = String(form.get("action") ?? "");
  const id = String(form.get("related") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const ref = String(form.get("ref") ?? "").trim();
  const amount = String(form.get("amount") ?? "").trim();
  const validNote = note.length >= 1 && note.length <= 1000;
  const validRef = ref.length >= 3 && ref.length <= 120;
  const lead = staff.access.master || staff.access.departments.finance === "lead";
  const params = new URLSearchParams({ queue:queueOf(form.get("queue")), item:target,
    page:String(listPage(form.get("page"))), ledger:String(listPage(form.get("ledger"))), result:"error" });
  if ((action === "assign" && lead && (id === "none" || uuid.test(id))) ||
      (action === "followup" && validNote) ||
      (action === "reconcile" && uuid.test(id) && validRef) ||
      (action === "submit" && uuid.test(id) && /^\d{1,10}(?:\.\d{1,2})?$/.test(amount) && Number(amount) > 0 && validNote) ||
      (["approve","reject","withdraw"].includes(action) && lead && uuid.test(id) && validNote) ||
      (action === "record" && lead && uuid.test(id) && validRef && form.get("bankConfirmed") === "yes")) {
    const { data,error } = await getSupabase().rpc("finance_workspace_change", {
      actor:staff.session.id,target,action,related:uuid.test(id) ? id : null,amount:action === "submit" ? Number(amount) : null,ref,note
    });
    if (data && !error) params.set("result","saved");
  }
  redirect(`/admin/finance/workspace?${params}`);
}

type FormContext = { target: string; queue: Queue; page: number; ledger: number };
function Fields({ context,action,related }: { context:FormContext; action?:string; related?:string }) {
  return <>
    {Object.entries(context).map(([name,value]) => <input key={name} type="hidden" name={name} value={value} />)}
    {action && <input type="hidden" name="action" value={action} />}
    {related && <input type="hidden" name="related" value={related} />}
  </>;
}

function Ledger({ detail,context,href }: { detail:Detail; context:FormContext; href:(n:number)=>string }) {
  return <Card className="grid gap-3">
    <div><h2 className="font-bold">Ledger and reconciliation</h2><p className="text-sm text-muted">Match posted receipts, refunds, and workshop transfers to a bank statement, gateway report, or voucher.</p></div>
    {detail.ledger.length === 0 && <p className="text-sm text-muted">No posted entries yet.</p>}
    {detail.ledger.slice(0,30).map((row) => {
      const posted = row.status === "paid" || row.status === "refunded";
      return <div key={row.id} className="grid gap-2 border-t border-line pt-3 text-sm">
        <div className="flex flex-wrap justify-between gap-2">
          <strong>{directions[row.payment_direction] ?? words(row.payment_direction)} · {words(row.payment_type)}</strong>
          <span>{rupees(row.amount)} · {words(row.status)}</span>
        </div>
        <span className="break-all text-muted">{indianDate(row.created_at)} · {row.reference_number ?? row.razorpay_payment_id ?? "No transaction reference"}{row.payment_method ? ` · ${words(row.payment_method)}` : ""}</span>
        {row.refunded_amount > 0 && <span>Refunded · {rupees(row.refunded_amount)}</span>}
        {posted && (row.evidence_ref ? <span className="break-all font-semibold text-brand-dark">Matched · {row.evidence_ref}</span> :
          <form action={updateFinance} className="flex flex-wrap items-end gap-2">
            <Fields context={context} action="reconcile" related={row.id} />
            <label className="grid min-w-0 gap-1 text-sm font-semibold">Statement or voucher reference
              <input className={selectors} name="ref" minLength={3} maxLength={120} required />
            </label>
            <Button type="submit" variant="secondary">Mark matched</Button>
          </form>)}
      </div>;
    })}
    <nav aria-label="Ledger pages" className="flex flex-wrap gap-2">
      {context.ledger > 1 && <Button href={href(context.ledger-1)} variant="secondary">Newer entries</Button>}
      {detail.ledger.length > 30 && context.ledger < 1000 && <Button href={href(context.ledger+1)} variant="secondary">Older entries</Button>}
    </nav>
  </Card>;
}

function Payouts({ detail,context,lead,actor }: { detail:Detail; context:FormContext; lead:boolean; actor:string }) {
  const releases = detail.releases.filter((release) => release.available > 0);
  return <Card className="grid gap-3">
    <div><h2 className="font-bold">Workshop payout review</h2><p className="text-sm text-muted">Prepare against a signed PO or QC release. A different authorized reviewer approves the request. Use your bank to transfer funds, then record the completed transfer here.</p></div>
    {detail.status === "cancelled" ? <p className="text-sm text-muted">This project is cancelled. New payouts are blocked.</p> :
      releases.length > 0 ? <form action={updateFinance} className="grid gap-3 border-y border-line py-3">
        <Fields context={context} action="submit" />
        <h3 className="font-semibold">Prepare a payout request</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-sm font-semibold">Release and remaining limit
            <select name="related" className={selectors} required defaultValue="">
              <option value="" disabled>Select a release</option>
              {releases.map((release) => <option key={release.id} value={release.id}>
                {release.gate === 0 ? "Signed PO" : `QC Gate ${release.gate}`} · {rupees(release.available)} · {release.id.slice(0,8)}
              </option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Requested amount (INR)
            <input className={selectors} name="amount" type="number" min="0.01" step="0.01" required />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-semibold">Preparation note
          <textarea name="note" maxLength={1000} rows={2} required className="rounded-lg border border-line p-3" />
        </label>
        <div><Button type="submit">Submit for approval</Button></div>
      </form> : <p className="text-sm text-muted">No release has a remaining payout limit.</p>}
    {detail.requests.length === 0 && <p className="text-sm text-muted">No payout requests yet.</p>}
    {detail.requests.map((request) => (
      <section key={request.id} className="grid gap-2 rounded-lg border border-line p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold tabular-nums">{rupees(request.amount)}</h3>
          <WorkspaceStatus tone={payoutTones[request.status]}>{payoutStatus[request.status]}</WorkspaceStatus>
        </div>
        <p className="break-words text-muted">Prepared by {request.preparer}{request.reviewer ? ` · Reviewed by ${request.reviewer}` : ""} · Release {request.release_id.slice(0,8)}</p>
        <p className="whitespace-pre-wrap break-words">{request.preparation_note}</p>
        {request.review_note && <p className="whitespace-pre-wrap break-words text-muted">{request.review_note}</p>}
        {lead && request.prepared_by !== actor && request.status === "submitted" && <form action={updateFinance} className="grid gap-2">
          <Fields context={context} related={request.id} />
          <h4 className="font-semibold">Review the payout request</h4>
          <label className="grid gap-1 text-sm font-semibold">Review note
            <textarea className="rounded-lg border border-line p-2" name="note" rows={2} maxLength={1000} required />
          </label>
          <div className="flex flex-wrap gap-2">
            {detail.status !== "cancelled" && <Button type="submit" name="action" value="approve">Approve for bank processing</Button>}
            <Button type="submit" variant="secondary" name="action" value="reject">Reject request</Button>
          </div>
        </form>}
        {lead && request.prepared_by !== actor && request.status === "approved" && <>
          {detail.status !== "cancelled" && <form action={updateFinance} className="grid gap-2">
            <Fields context={context} action="record" related={request.id} />
            <h4 className="font-semibold">Record a completed bank transfer</h4>
            <label className="grid gap-1 text-sm font-semibold">Completed transfer UTR
              <input name="ref" minLength={3} maxLength={120} required className={selectors} />
            </label>
            <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" name="bankConfirmed" value="yes" required />I checked that the bank transfer completed for this workshop and amount.</label>
            <div><Button type="submit" variant="secondary">Record completed transfer</Button></div>
          </form>}
          <details><summary className="cursor-pointer font-semibold">Withdraw approval before transfer</summary>
            <form action={updateFinance} className="mt-2 grid gap-2">
              <Fields context={context} action="withdraw" related={request.id} />
              <label className="grid gap-1 text-sm font-semibold">Reason
                <textarea className="rounded-lg border border-line p-2" name="note" rows={2} maxLength={1000} required />
              </label>
              <div><Button type="submit" variant="secondary">Withdraw approval</Button></div>
            </form>
          </details>
        </>}
        {lead && request.prepared_by === actor && (request.status === "submitted" || request.status === "approved") &&
          <p className="text-muted">Another authorized reviewer must handle this request.</p>}
      </section>
    ))}
  </Card>;
}

export default async function FinanceWorkspace({ searchParams }: {
  searchParams:Promise<{ queue?:string; item?:string; page?:string; ledger?:string; result?:string }>;
}) {
  const staff = await getStaffFromCookie();
  if (!staff) redirect("/auth?mode=login");
  if (!staff.access.master && !staff.access.departments.finance) redirect("/admin/staff");
  const params = await searchParams;
  const target = params.item;
  if (target && !uuid.test(target)) notFound();
  const lead = staff.access.master || staff.access.departments.finance === "lead";
  const allowed = (key:string) => lead || !["all","unassigned"].includes(key);
  const selected = queueOf(params.queue);
  const queue = allowed(selected) ? selected : "mine";
  const page = listPage(params.page);
  const ledger = listPage(params.ledger);
  const db = getSupabase();
  const actor = staff.session.id;
  const [records,roster] = await Promise.all([
    target ? db.rpc("finance_workspace_detail",{ actor,target,ledger_offset:(ledger-1)*30 }) :
      db.rpc("finance_workspace_queue",{ actor,queue,page_offset:(page-1)*30 }),
    lead ? db.rpc("finance_workspace_roster",{ actor }) : null
  ]);
  if (records.error || roster?.error) throw new Error("Unable to load Finance workspace");
  const detail = target ? records.data as unknown as Detail | null : null;
  const items = target ? [] : (records.data ?? []) as unknown as Item[];
  const team = (roster?.data ?? []) as unknown as Member[];
  const href = (view:string,n=1) => `/admin/finance/workspace?queue=${view}&page=${n}`;
  const context = { target:target ?? "",queue,page,ledger };
  const summary = (item: Item) => ({
    owner: workspaceOwner(item.assigned_to, actor, team),
    status: <WorkspaceStatus tone={item.status === "cancelled" ? "blocked" : item.operations_request ? "attention" : "neutral"}><span className="capitalize">{words(item.status)}</span></WorkspaceStatus>,
    nextAction: item.operations_request ? "Review the Operations follow-up" :
      queue === "payouts" ? "Review payout status and release limits" :
      queue === "reconcile" ? "Match posted entries to evidence" : "Review balances and ledger activity",
  });
  return <PortalShell title="Finance workspace" sidebarTitle={staff.access.master ? "Master Admin" : "RKISPro Staff"} role="admin" userId={actor}
    showNotifications={staff.access.master} links={staffWorkspaceLinks(staff.access)}>
    <nav aria-label="Finance queues" className="workspace-filters">
      {Object.entries(queues).filter(([key])=>allowed(key)).map(([key,label]) => (
        <Link key={key} href={href(key)} aria-current={key === queue ? "page" : undefined}
          className="workspace-filter">{label}</Link>
      ))}
    </nav>
    {params.result === "saved" && <WorkspaceNotice>Finance update saved.</WorkspaceNotice>}
    {params.result === "error" && <WorkspaceNotice error>The update could not be saved. Check ownership, approval status, remaining release limits, and transaction references.</WorkspaceNotice>}
    {!target ? <Card className="grid gap-3">
      <h2 className="font-bold">{queues[queue]}</h2>
      {items.length === 0 && <p className="text-sm text-muted">No projects in this queue.</p>}
      {items.slice(0,30).map((item) => (
        <WorkQueueRow key={item.id} href={`${href(queue,page)}&item=${item.id}`}
              title={item.title}
              context={item.operations_request ? "Operations follow-up requested" : null}
              {...summary(item)}
            />
      ))}
      <nav aria-label="Finance projects pages" className="flex gap-2">
        {page > 1 && <Button href={href(queue,page-1)} variant="secondary">Previous</Button>}
        {items.length > 30 && page < 1000 && <Button href={href(queue,page+1)} variant="secondary">Next</Button>}
      </nav>
    </Card> : !detail ? <Card><p className="text-sm text-muted">This project is unavailable in your Finance workspace.</p></Card> : <>
      <div className="flex flex-wrap gap-2">
        <Button href={href(queue,page)} variant="secondary">Back to queue</Button>
        {staff.access.master && <Button href={`/admin/projects/${detail.id}/finance`} variant="secondary">Open Master Admin ledger</Button>}
      </div>
      <Card className="grid gap-3">
        <h2 className="break-words text-xl font-bold">{detail.title}</h2>
        <WorkSummary {...summary(detail)} />
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {([["Buyer receipts",detail.total_received],["Buyer balance",detail.pending_customer_balance],
            ["Workshop paid",detail.vendor_paid],["Workshop payable",detail.pending_vendor_payout]] as const).map(([label,value]) => (
            <div key={label} className="rounded-lg border border-line p-3"><dt className="font-semibold">{label}</dt><dd className="tabular-nums">{rupees(value)}</dd></div>
          ))}
        </dl>
        {lead && <form action={updateFinance} className="workspace-owner">
          <Fields context={context} action="assign" />
          <label className="grid gap-1 text-sm font-semibold">Finance owner
            <select name="related" className={selectors} defaultValue={detail.assigned_to ?? "none"}>
              <option value="none">Unassigned</option>
              {detail.assigned_to && !team.some((member)=>member.id===detail.assigned_to) && <option disabled value={detail.assigned_to}>Outside Finance roster</option>}
              {team.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>
          <Button type="submit" variant="secondary">Save owner</Button>
        </form>}
      </Card>
      <Card className="grid gap-3">
        <h2 className="font-bold">Operations follow-up</h2>
        {detail.handoff && <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm">{detail.handoff}</p>}
        {detail.feedback && <p className="whitespace-pre-wrap break-words text-sm"><strong>Latest Finance update</strong><br />{detail.feedback}</p>}
        <form action={updateFinance} className="grid gap-2">
          <Fields context={context} action="followup" />
          <label className="grid gap-1 text-sm font-semibold">Update for Operations
            <textarea name="note" maxLength={1000} rows={2} required className="rounded-lg border border-line p-3" />
          </label>
          <p className="text-sm text-muted">Share the next action here. Keep bank references and payment details in the Finance ledger.</p>
          <div><Button type="submit" variant="secondary">Record update</Button></div>
        </form>
      </Card>
      <Payouts detail={detail} context={context} lead={lead} actor={actor} />
      <Ledger detail={detail} context={context} href={(n)=>`${href(queue,page)}&item=${detail.id}&ledger=${n}`} />
    </>}
  </PortalShell>;
}
