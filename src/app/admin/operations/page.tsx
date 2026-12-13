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

type Kind = "project" | "visit";
const queues = { mine: "My work", all: "All active", awarded: "New awards", unassigned: "Unassigned",
  at_risk: "At risk", quality: "Awaiting QC", finance: "Awaiting finance" } as const;
const states = { on_track: "On track", blocked: "Blocked", awaiting_quality: "Awaiting QC", awaiting_finance: "Awaiting finance" } as const;
const lifecycle: Record<string, string> = { awarded: "Awarded", in_progress: "In progress", on_hold: "On hold",
  pending: "Pending", assigned: "Assigned to workshop", accepted: "Accepted" };
type Queue = keyof typeof queues;
type State = keyof typeof states;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Item = {
  kind: Kind; id: string; title: string; location: string; status: string; workshop: string;
  recorded_date: string | null; planned_date: string | null; state: State | null; assigned_to: string | null;
};
type Update = { id: number; state: State; planned_date: string | null; note: string; author: string; created_at: string };
type Member = { id: string; name: string };
type Detail = Item & {
  description: string | null; drawing_urls?: string[]; history: Update[];
  advance_recorded?: boolean; qc_gates?: Record<string, "passed" | "rework">;
  milestones?: { id: string; title: string; status: string; due_date: string | null }[];
  urgency?: string; preferred_time?: string; safety_requirements?: string | null;
};

function readQueue(value: unknown): Queue {
  return typeof value === "string" && Object.hasOwn(queues, value) ? value as Queue : "mine";
}

async function updateOperations(form: FormData) {
  "use server";
  const staff = await getStaffFromCookie();
  if (!staff || (!staff.access.master && !staff.access.departments.operations)) redirect("/admin/staff");
  const target = String(form.get("target") ?? "");
  const kind = String(form.get("kind") ?? "");
  if (!uuid.test(target) || (kind !== "project" && kind !== "visit")) redirect("/admin/operations");
  const queue = readQueue(form.get("queue"));
  const query = new URLSearchParams({ kind, queue, item: target, result: "error" });
  const page = String(form.get("page") ?? "");
  if (/^\d{1,4}$/.test(page)) query.set("page", page);
  const action = String(form.get("action") ?? "");
  const value = String(form.get("value") ?? "");
  const schedule = String(form.get("schedule") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const parsed = schedule ? new Date(schedule + "T00:00:00Z") : null;
  const dateOk = !schedule || (/^\d{4}-\d{2}-\d{2}$/.test(schedule) && parsed &&
    Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === schedule);
  const canAssign = staff.access.master || staff.access.departments.operations === "lead";
  if ((action === "assign" && canAssign && (value === "none" || uuid.test(value))) ||
      (action === "update" && Object.hasOwn(states, value) && dateOk && note.length >= 1 && note.length <= 1000)) {
    const { data, error } = await getSupabase().rpc("operations_change", {
      actor: staff.session.id, item_kind: kind, target, action, value: value === "none" ? null : value,
      schedule: action === "update" && schedule ? schedule : null, note
    });
    if (data && !error) query.set("result", "saved");
  }
  redirect(`/admin/operations?${query}`);
}

function Fields({ item, kind, queue, page, action }: { item: string; kind: Kind; queue: Queue; page: number; action: "assign" | "update" }) {
  return <>
    <input type="hidden" name="target" value={item} />
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="queue" value={queue} />
    <input type="hidden" name="page" value={page} />
    <input type="hidden" name="action" value={action} />
  </>;
}

export default async function OperationsPage({ searchParams }: {
  searchParams: Promise<{ kind?: string; queue?: string; item?: string; page?: string; result?: string }>;
}) {
  const staff = await getStaffFromCookie();
  if (!staff) redirect("/auth?mode=login");
  if (!staff.access.master && !staff.access.departments.operations) redirect("/admin/staff");
  const params = await searchParams;
  const kind: Kind = params.kind === "visit" ? "visit" : "project";
  const target = params.item;
  if (target && !uuid.test(target)) notFound();
  const canAssign = staff.access.master || staff.access.departments.operations === "lead";
  const requestedQueue = readQueue(params.queue);
  const queue = (!canAssign && ["all","unassigned"].includes(requestedQueue)) ||
    (kind === "visit" && requestedQueue === "awarded") ? "mine" : requestedQueue;
  const requestedPage = Number(params.page);
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000 ? requestedPage : 1;
  const actor = staff.session.id;
  const db = getSupabase();
  const [records, roster, feedback, financeFeedbackResult] = await Promise.all([
    target ? db.rpc("operations_detail", { actor, item_kind: kind, target }) :
      db.rpc("operations_queue", { actor, item_kind: kind, queue, page_offset: (page - 1) * 30 }),
    canAssign ? db.rpc("operations_roster", { actor }) : null,
    target && kind === "project" ? db.rpc("quality_feedback_for_operations", { actor, target }) : null,
    target && kind === "project" ? db.rpc("finance_feedback_for_operations", { actor, target }) : null
  ]);
  if (records.error || roster?.error) throw new Error("Unable to load Project Operations");
  const detail = target ? records.data as unknown as Detail | null : null;
  const items = target ? [] : (records.data ?? []) as unknown as Item[];
  const members = (roster?.data ?? []) as unknown as Member[];
  const href = (view: Queue, listPage = 1) => `/admin/operations?kind=${kind}&queue=${view}&page=${listPage}`;
  const current = detail?.history[0];
  const qualityFeedback = feedback?.data as { note: string; created_at: string } | null | undefined;
  const financeFeedback = financeFeedbackResult?.data as { note: string } | null | undefined;

  const summary = (item: Item) => ({
    owner: workspaceOwner(item.assigned_to, actor, members),
    status: <WorkspaceStatus tone={item.state === "blocked" ? "blocked" : item.state?.startsWith("awaiting_") ? "attention" : "neutral"}>{item.state ? states[item.state] : lifecycle[item.status] ?? item.status}</WorkspaceStatus>,
    nextAction: item.state ? ({
      on_track: "Review the plan and upcoming work",
      blocked: "Review and update the blocker",
      awaiting_quality: "Check the latest Quality update",
      awaiting_finance: "Check the latest Finance update",
    })[item.state] : "Review the record and set a plan",
  });
  return (
    <PortalShell title="Project Operations" sidebarTitle={staff.access.master ? "Master Admin" : "RKISPro Staff"} role="admin" userId={actor}
      showNotifications={staff.access.master} links={staffWorkspaceLinks(staff.access)}>
      <nav aria-label="Operations work types" className="workspace-filters">
        <Link className="workspace-filter" href="/admin/operations" aria-current={kind === "project" ? "page" : undefined}>Projects</Link>
        <Link className="workspace-filter" href="/admin/operations?kind=visit" aria-current={kind === "visit" ? "page" : undefined}>Site visits</Link>
      </nav>
      <nav aria-label="Operations queues" className="workspace-filters">
        {Object.entries(queues).filter(([key]) => (canAssign || !["all","unassigned"].includes(key)) && (kind === "project" || key !== "awarded"))
          .map(([key, label]) => <Link key={key} href={href(readQueue(key))} aria-current={key === queue ? "page" : undefined}
            className="workspace-filter">{label}</Link>)}
      </nav>
      {params.result === "saved" && <WorkspaceNotice>Operations update saved.</WorkspaceNotice>}
      {params.result === "error" && <WorkspaceNotice error>The update could not be saved. Check the record is active, your access is current, and the form is complete.</WorkspaceNotice>}
      {!target ? (
        <Card className="grid gap-3">
          <h2 className="font-bold">{queues[queue]}</h2>
          {items.length === 0 && <p className="text-sm text-muted">No active work in this queue.</p>}
          {items.slice(0, 30).map((item) => (
            <WorkQueueRow key={item.id} href={`${href(queue, page)}&item=${item.id}`}
              title={item.title}
              context={<>{item.location} · {item.workshop || "Workshop not assigned"} · {item.planned_date ?? item.recorded_date ?? "No date set"}</>}
              {...summary(item)}
            />
          ))}
          <nav aria-label="Operations pages" className="flex gap-2">
            {page > 1 && <Button href={href(queue, page - 1)} variant="secondary">Previous</Button>}
            {items.length > 30 && page < 1000 && <Button href={href(queue, page + 1)} variant="secondary">Next</Button>}
          </nav>
        </Card>
      ) : !detail ? (
        <Card><p className="text-sm text-muted">This record is unavailable in your active Operations queue.</p></Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button href={href(queue, page)} variant="secondary">Back to queue</Button>
            {staff.access.master && <Button variant="secondary" href={kind === "project" ? `/admin/projects/${detail.id}` : `/admin/quick-bookings/${detail.id}`}>Open Master Admin record</Button>}
          </div>
          <Card className="grid gap-3">
            <div>
              <h2 className="break-words text-xl font-bold">{detail.title}</h2>
              <p className="text-sm text-muted">{lifecycle[detail.status]} · {detail.location} · {detail.workshop || "Workshop not assigned"}</p>
            </div>
            <WorkSummary {...summary(detail)} />
            <p className="whitespace-pre-wrap break-words text-sm">{detail.description}</p>
            <p className="text-sm">{kind === "project" ? "Delivery date on record" : "Buyer’s preferred date"} · {detail.recorded_date ?? "Not set"}{detail.preferred_time ? ` · ${detail.preferred_time}` : ""}</p>
            {kind === "visit" && <p className="text-sm">Urgency · {detail.urgency}{detail.safety_requirements ? ` · Safety requirements: ${detail.safety_requirements}` : ""}</p>}
            <div className="flex flex-wrap gap-2">
              {detail.drawing_urls?.filter((file) => file.startsWith(privateFilePrefix) && privateFileKeyPattern.test(file.slice(privateFilePrefix.length)))
                .map((file, index) => <a key={file} className="btn-secondary" href={file} target="_blank" rel="noreferrer">Open drawing {index + 1}</a>)}
            </div>
            {canAssign && <form action={updateOperations} className="workspace-owner">
              <Fields item={detail.id} kind={kind} queue={queue} page={page} action="assign" />
              <label className="grid gap-1 text-sm font-semibold">Operations owner
                <select name="value" defaultValue={detail.assigned_to ?? "none"} className="ui-control w-full">
                  <option value="none">Unassigned</option>
                  {detail.assigned_to && !members.some((member) => member.id === detail.assigned_to) &&
                    <option value={detail.assigned_to} disabled>Outside Operations roster</option>}
                  {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
              </label>
              <Button variant="secondary" type="submit">Save owner</Button>
            </form>}
          </Card>
          {kind === "project" && <Card className="grid gap-3">
            <h2 className="font-bold">QC and payment checks</h2>
            {qualityFeedback && <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <h3 className="font-semibold">Latest Quality update</h3>
              <p className="whitespace-pre-wrap break-words">{qualityFeedback.note}</p>
            </div>}
            {financeFeedback && <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <h3 className="font-semibold">Latest Finance update</h3>
              <p className="whitespace-pre-wrap break-words">{financeFeedback.note}</p>
            </div>}
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              {["Material verification", "Weld and fit-up", "Final dimensional release"].map((label, index) => {
                const outcome = detail.qc_gates?.[index + 1];
                return <div key={label} className="rounded-lg border border-line p-3"><dt className="font-semibold">{label}</dt>
                  <dd>{outcome === "passed" ? "Passed" : outcome === "rework" ? "Rework required" : "Awaiting inspection"}</dd></div>;
              })}
              <div className="rounded-lg border border-line p-3"><dt className="font-semibold">Buyer advance</dt>
                <dd>{detail.advance_recorded ? "Receipt recorded" : "No receipt recorded"}</dd></div>
            </dl>
            {detail.milestones && detail.milestones.length > 0 && <ul className="divide-y divide-line">
              {detail.milestones.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span>{item.title}</span><span className="text-muted">{item.status.replaceAll("_"," ")} · {item.due_date ?? "No due date"}</span>
              </li>)}
            </ul>}
          </Card>}
          <Card className="grid gap-4">
            <h2 className="font-bold">Plan and blockers</h2>
            <form action={updateOperations} className="grid gap-3">
              <Fields item={detail.id} kind={kind} queue={queue} page={page} action="update" />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-semibold">Operations status
                  <select name="value" defaultValue={current?.state ?? "on_track"} className="min-h-11 rounded-lg border border-line px-3">
                    {Object.entries(states).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-semibold">Internal planned date
                  <input name="schedule" type="date" defaultValue={current?.planned_date ?? ""} className="min-h-11 rounded-lg border border-line px-3" />
                </label>
              </div>
              <label className="grid gap-1 text-sm font-semibold">Update or next action
                <textarea name="note" required rows={3} maxLength={1000} className="rounded-lg border border-line p-3" />
              </label>
              <div><Button type="submit">Record update</Button></div>
            </form>
            <p className="text-sm text-muted">Planning updates stay internal. Use the existing approval workflows for inspection decisions, dispatch, and payments.</p>
            {detail.history.length > 0 && <ul aria-label="Recent operations updates" className="divide-y divide-line">
              {detail.history.map((entry) => <li key={entry.id} className="grid gap-1 py-3 text-sm">
                <span className="font-semibold">{states[entry.state]}{entry.planned_date ? ` · ${entry.planned_date}` : ""}</span>
                <span className="whitespace-pre-wrap break-words">{entry.note}</span>
                <span className="text-muted">{entry.author} · <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</time></span>
              </li>)}
            </ul>}
          </Card>
        </>
      )}
    </PortalShell>
  );
}
