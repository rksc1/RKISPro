import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { WorkQueueRow, WorkSummary, WorkspaceNotice, WorkspaceStatus, workspaceOwner } from "@/components/ui/WorkspaceQueue";
import { getStaffFromCookie } from "@/lib/auth";
import { staffWorkspaceLinks } from "@/lib/auth/staff-access";
import { getSupabase } from "@/lib/db";
import { privateFileKeyPattern, privateFilePrefix } from "@/lib/private-storage";

const queues = { mine: "My work", all: "All active", unassigned: "Unassigned", handoff: "From Operations", rework: "Rework", follow_up: "Follow-up" } as const;
const states = { under_review: "Under review", follow_up: "Follow-up required", review_complete: "Coordination complete" } as const;
const gates = [{ id: 1, label: "Material before cutting" }, { id: 2, label: "Weld and fit-up before paint" }, { id: 3, label: "Final dimensions before dispatch" }];
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Kind = "project" | "workshop";
type Queue = keyof typeof queues;
type State = keyof typeof states;
type Named = { id: string; name: string };
type Roster = { staff: Named[]; inspectors: Named[] };
type Item = { id: string; title: string; location: string; assigned_to: string | null; state: State | null; operations_request: boolean };
type Detail = Item & {
  handoff?: string | null; drawing_urls?: string[]; inspector_id?: string | null; inspector_name?: string | null;
  inspector_active?: boolean; gates?: Record<number, "passed" | "rework">;
  inspections?: { id: string; gate: number; passed: boolean; evidence: string; inspected_at: string }[];
  tier?: string | null; audit_score?: number | null; audited_at?: string | null;
  history: { id: number; state: State; note: string; author: string; created_at: string }[];
};

function readQueue(value: unknown): Queue {
  return typeof value === "string" && Object.hasOwn(queues,value) ? value as Queue : "mine";
}

async function updateQuality(form: FormData) {
  "use server";
  const staff = await getStaffFromCookie();
  if (!staff || (!staff.access.master && !staff.access.departments.quality)) redirect("/admin/staff");
  const target = String(form.get("target") ?? "");
  const kind = form.get("kind");
  if (!uuid.test(target) || (kind !== "project" && kind !== "workshop")) redirect("/admin/quality");
  const query = new URLSearchParams({ kind, queue: readQueue(form.get("queue")), item: target, result: "error" });
  const action = String(form.get("action") ?? "");
  const value = String(form.get("value") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const canLead = staff.access.master || staff.access.departments.quality === "lead";
  if ((canLead && action === "assign" && (value === "none" || uuid.test(value))) ||
      (canLead && action === "inspector" && kind === "project" && uuid.test(value)) ||
      (action === "review" && Object.hasOwn(states,value) && note.length >= 1 && note.length <= 1000)) {
    const { data, error } = await getSupabase().rpc("quality_change", {
      actor: staff.session.id, item_kind: kind, target, action, value: value === "none" ? null : value, note
    });
    if (data && !error) query.set("result","saved");
  }
  redirect(`/admin/quality?${query}`);
}

function Fields({ kind, queue, target, action }: { kind: Kind; queue: Queue; target: string; action: string }) {
  return <>
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="queue" value={queue} />
    <input type="hidden" name="target" value={target} />
    <input type="hidden" name="action" value={action} />
  </>;
}

export default async function QualityPage({ searchParams }: {
  searchParams: Promise<{ kind?: string; queue?: string; item?: string; page?: string; result?: string }>;
}) {
  const staff = await getStaffFromCookie();
  if (!staff) redirect("/auth?mode=login");
  if (!staff.access.master && !staff.access.departments.quality) redirect("/admin/staff");
  const canLead = staff.access.master || staff.access.departments.quality === "lead";
  const params = await searchParams;
  const kind: Kind = params.kind === "workshop" ? "workshop" : "project";
  const allowedQueue = (key: string) => (canLead || !["all","unassigned"].includes(key)) &&
    (kind === "project" || !["handoff","rework"].includes(key));
  const requested = readQueue(params.queue);
  const queue = allowedQueue(requested) ? requested : "mine";
  const target = params.item;
  if (target && !uuid.test(target)) notFound();
  const requestedPage = Number(params.page);
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000 ? requestedPage : 1;
  const db = getSupabase();
  const actor = staff.session.id;
  const [records, roster] = await Promise.all([
    target ? db.rpc("quality_detail", { actor,item_kind:kind,target }) :
      db.rpc("quality_queue", { actor,item_kind:kind,queue,page_offset:(page-1)*30 }),
    canLead ? db.rpc("quality_roster", { actor }) : null
  ]);
  if (records.error || roster?.error) throw new Error("Unable to load Quality & Compliance");
  const detail = target ? records.data as unknown as Detail | null : null;
  const items = target ? [] : (records.data ?? []) as unknown as Item[];
  const people = (roster?.data ?? { staff: [],inspectors: [] }) as unknown as Roster;
  const href = (view: string, n = 1) => `/admin/quality?kind=${kind}&queue=${view}&page=${n}`;

  const summary = (item: Item) => ({
    owner: workspaceOwner(item.assigned_to, actor, people.staff),
    status: <WorkspaceStatus tone={item.state === "follow_up" ? "attention" : item.state === "review_complete" ? "complete" : "neutral"}>{item.state ? states[item.state] : "Awaiting coordination"}</WorkspaceStatus>,
    nextAction: item.state === "review_complete" ? "Check for new evidence or follow-up" :
      kind === "project" ? "Review inspection progress and follow-up" : "Review the workshop audit and follow-up",
  });
  return (
    <PortalShell title="Quality & Compliance" sidebarTitle={staff.access.master ? "Master Admin" : "RKISPro Staff"} role="admin" userId={actor}
      showNotifications={staff.access.master} links={staffWorkspaceLinks(staff.access)}>
      <nav aria-label="Quality work types" className="workspace-filters">
        <Link className="workspace-filter" href="/admin/quality" aria-current={kind === "project" ? "page" : undefined}>Project inspections</Link>
        <Link className="workspace-filter" href="/admin/quality?kind=workshop" aria-current={kind === "workshop" ? "page" : undefined}>Workshop audit follow-up</Link>
      </nav>
      <nav aria-label="Quality queues" className="workspace-filters">
        {Object.entries(queues).filter(([key]) => allowedQueue(key)).map(([key,label]) => (
          <Link key={key} href={href(key)} aria-current={key === queue ? "page" : undefined}
            className="workspace-filter">{label}</Link>
        ))}
      </nav>
      {params.result === "saved" && <WorkspaceNotice>Quality update saved.</WorkspaceNotice>}
      {params.result === "error" && <WorkspaceNotice error>The update could not be saved. Check your access. Inspector assignments require an active and independent inspector.</WorkspaceNotice>}
      {!target ? (
        <Card className="grid gap-3">
          <h2 className="font-bold">{queues[queue]}</h2>
          {items.length === 0 && <p className="text-sm text-muted">No items in this queue.</p>}
          {items.slice(0,30).map((item) => (
            <WorkQueueRow key={item.id} href={`${href(queue,page)}&item=${item.id}`}
              title={item.title}
              context={<>{item.location}{item.operations_request ? " · Operations requested QC" : ""}</>}
              {...summary(item)}
            />
          ))}
          <nav aria-label="Quality pages" className="flex gap-2">
            {page > 1 && <Button href={href(queue,page-1)} variant="secondary">Previous</Button>}
            {items.length > 30 && page < 1000 && <Button href={href(queue,page+1)} variant="secondary">Next</Button>}
          </nav>
        </Card>
      ) : !detail ? <Card><p className="text-sm text-muted">This item is unavailable in your active Quality queue.</p></Card> : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button href={href(queue,page)} variant="secondary">Back to queue</Button>
            {staff.access.master && <Button href={kind === "project" ? `/admin/projects/${detail.id}` : `/admin/vendors/${detail.id}`} variant="secondary">Open Master Admin record</Button>}
          </div>
          <Card className="grid gap-3">
            <div><h2 className="break-words text-xl font-bold">{detail.title}</h2><p className="text-sm text-muted">{detail.location}</p></div>
            <WorkSummary {...summary(detail)} />
            {detail.handoff && <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm"><strong>{kind === "project" ? "Operations handoff" : "Sourcing audit follow-up"}</strong><br />{detail.handoff}</p>}
            <div className="flex flex-wrap gap-2">{detail.drawing_urls?.filter((file) => file.startsWith(privateFilePrefix) && privateFileKeyPattern.test(file.slice(privateFilePrefix.length)))
              .map((file,index) => <a key={file} className="btn-secondary" href={file} target="_blank" rel="noreferrer">Open drawing {index + 1}</a>)}</div>
            {canLead && <form action={updateQuality} className="workspace-owner">
              <Fields kind={kind} queue={queue} target={detail.id} action="assign" />
              <label className="grid gap-1 text-sm font-semibold">Quality owner
                <select name="value" defaultValue={detail.assigned_to ?? "none"} className="ui-control w-full">
                  <option value="none">Unassigned</option>
                  {detail.assigned_to && !people.staff.some((member) => member.id === detail.assigned_to) && <option value={detail.assigned_to} disabled>Outside Quality roster</option>}
                  {people.staff.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
              </label>
              <Button type="submit" variant="secondary">Save owner</Button>
            </form>}
          </Card>
          {kind === "project" ? <Card className="grid gap-4">
            <h2 className="font-bold">Physical inspection register</h2>
            <p className="text-sm">Independent inspector · {detail.inspector_name ?? "Unassigned"}{detail.inspector_name && !detail.inspector_active ? " (inactive)" : ""}</p>
            {canLead && people.inspectors.length > 0 && <form action={updateQuality} className="flex flex-wrap items-end gap-2">
              <Fields kind={kind} queue={queue} target={detail.id} action="inspector" />
              <label className="grid gap-1 text-sm font-semibold">Active inspector
                <select name="value" required defaultValue={people.inspectors.some((person) => person.id === detail.inspector_id) ? detail.inspector_id ?? "" : ""}
                  className="ui-control w-full">
                  <option value="" disabled>Select inspector</option>
                  {people.inspectors.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
              </label>
              <Button type="submit" variant="secondary">Assign inspector</Button>
            </form>}
            <dl className="grid gap-2 sm:grid-cols-3">{gates.map(({id,label}) => (
              <div key={id} className="rounded-lg border border-line p-3 text-sm">
                <dt className="font-semibold">{id}. {label}</dt>
                <dd className="mt-2">
                  {detail.gates?.[id] === "passed" ? <WorkspaceStatus tone="complete">Passed</WorkspaceStatus> :
                    detail.gates?.[id] === "rework" ? <WorkspaceStatus tone="blocked">Rework required</WorkspaceStatus> :
                    <WorkspaceStatus>Awaiting inspection</WorkspaceStatus>}
                </dd>
              </div>
            ))}</dl>
            {detail.inspections && detail.inspections.length > 0 && <details>
              <summary className="cursor-pointer font-semibold">Inspection evidence and rework history</summary>
              <ul className="mt-2 divide-y divide-line">{detail.inspections.map((record) => (
                <li key={record.id} className="grid gap-1 py-3 text-sm">
                  <strong>Gate {record.gate} · {record.passed ? "Passed" : "Rework required"}</strong>
                  <p className="whitespace-pre-wrap break-words">{record.evidence}</p>
                  <time className="text-muted" dateTime={record.inspected_at}>{new Date(record.inspected_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</time>
                </li>
              ))}</ul>
            </details>}
            <p className="text-sm text-muted">Physical gate decisions are recorded by the assigned independent inspector in the inspection portal.</p>
          </Card> : <Card className="grid gap-2">
            <h2 className="font-bold">Workshop audit status</h2>
            <p className="text-sm">Tier · {detail.tier ?? "Not recorded"}{detail.audit_score != null ? ` · Latest audit score ${detail.audit_score}` : ""}</p>
            {detail.audited_at && <p className="text-sm text-muted">Latest audit · {detail.audited_at}</p>}
            <p className="text-sm text-muted">Record verification follow-up below. The existing workshop audit workflow controls official clearance.</p>
          </Card>}
          <Card className="grid gap-3">
            <h2 className="font-bold">Quality coordination</h2>
            <form action={updateQuality} className="grid gap-3">
              <Fields kind={kind} queue={queue} target={detail.id} action="review" />
              <label className="grid gap-1 text-sm font-semibold">Review status
                <select name="value" defaultValue={detail.history[0]?.state ?? "under_review"} className="min-h-11 rounded-lg border border-line px-3">
                  {Object.entries(states).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">Follow-up or next action
                <textarea name="note" required rows={3} maxLength={1000} className="rounded-lg border border-line p-3" />
              </label>
              {kind === "project" && <p className="text-sm text-muted">The latest coordination note is visible to authorized Project Operations staff. Keep private evidence and payment details in their dedicated records.</p>}
              <div><Button type="submit">Save coordination update</Button></div>
            </form>
            {detail.history.length > 0 && <ul className="divide-y divide-line" aria-label="Quality coordination history">
              {detail.history.map((entry) => <li key={entry.id} className="grid gap-1 py-3 text-sm">
                <strong>{states[entry.state]}</strong><p className="whitespace-pre-wrap break-words">{entry.note}</p>
                <span className="text-muted">{entry.author} · <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</time></span>
              </li>)}
            </ul>}
          </Card>
        </>
      )}
    </PortalShell>
  );
}
