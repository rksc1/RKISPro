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

const queues = { mine: "My work", unassigned: "Unassigned", all: "Handoff queue", bids: "Bid follow-up" } as const;
type Queue = keyof typeof queues;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const statuses: Record<string, string> = {
  Pending: "Awaiting approval", Approved: "Ready to invite", Distributed: "Awaiting bids", quotes_ready: "Quotes ready"
};
type Item = { id: string; project_title: string; service_type: string; location: string; status: string; deadline: string; assigned_to: string | null };
type Member = { id: string; name: string };
type Detail = Item & {
  description: string; note: string; drawing_urls: string[]; minimum_badge: string | null; tolerance_mm: number | null;
  candidates: { id: string; company_name: string; location: string; services: string[]; verified_badge: string; tolerance_mm: number }[];
  invitations: { id: string; company_name: string; status: string }[];
};

function getQueue(value: unknown): Queue {
  return typeof value === "string" && Object.hasOwn(queues, value) ? value as Queue : "mine";
}

async function changeSourcing(form: FormData) {
  "use server";
  const staff = await getStaffFromCookie();
  if (!staff || (!staff.access.master && !staff.access.departments.sourcing)) redirect("/admin/staff");
  const target = String(form.get("item") ?? "");
  if (!uuid.test(target)) redirect("/admin/sourcing");
  const actor = staff.session.id;
  const action = form.get("action");
  const db = getSupabase();
  let result = "error";
  if (action === "assign") {
    const owner = String(form.get("owner") ?? "");
    if ((staff.access.master || staff.access.departments.sourcing === "lead") && (owner === "none" || uuid.test(owner))) {
      const response = await db.rpc("sourcing_assign", { actor, target, owner: owner === "none" ? null : owner });
      if (response.data && !response.error) result = "assigned";
    }
  } else if (action === "invite") {
    const workshops = Array.from(new Set(form.getAll("workshop").map(String)));
    if (workshops.length >= 1 && workshops.length <= 30 && workshops.every((id) => uuid.test(id))) {
      const response = await db.rpc("sourcing_invite", { actor, target, workshops });
      if (!response.error && response.data !== null && response.data >= 0) result = response.data === 0 ? "already-sent" : "invited";
    }
  }
  const params = new URLSearchParams({ queue: getQueue(form.get("queue")), item: target, result });
  redirect(`/admin/sourcing?${params}`);
}

function SourcingFields({ item, queue, action }: { item: string; queue: Queue; action: "assign" | "invite" }) {
  return <>
    <input type="hidden" name="item" value={item} />
    <input type="hidden" name="queue" value={queue} />
    <input type="hidden" name="action" value={action} />
  </>;
}

export default async function SourcingPage({ searchParams }: {
  searchParams: Promise<{ queue?: string; item?: string; page?: string; search?: string; result?: string }>;
}) {
  const staff = await getStaffFromCookie();
  if (!staff) redirect("/auth?mode=login");
  if (!staff.access.master && !staff.access.departments.sourcing) redirect("/admin/staff");
  const canAssign = staff.access.master || staff.access.departments.sourcing === "lead";
  const params = await searchParams;
  const requestedQueue = getQueue(params.queue);
  const queue = !canAssign && (requestedQueue === "all" || requestedQueue === "unassigned") ? "mine" : requestedQueue;
  const pageNumber = Number(params.page);
  const page = Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 1000 ? pageNumber : 1;
  const target = params.item;
  if (target && !uuid.test(target)) notFound();
  const actor = staff.session.id;
  const search = (params.search ?? "").trim().slice(0, 120);
  const db = getSupabase();
  const [records, roster] = await Promise.all([
    target ? db.rpc("sourcing_detail", { actor, target, workshop_search: search }) :
      db.rpc("sourcing_queue", { actor, queue, page_offset: (page - 1) * 30 }),
    canAssign ? db.rpc("sourcing_roster", { actor }) : null
  ]);
  if (records.error || roster?.error) throw new Error("Unable to load the sourcing workspace");
  const detail = target ? records.data as unknown as Detail | null : null;
  const items = target ? [] : (records.data ?? []) as unknown as Item[];
  const members = (roster?.data ?? []) as unknown as Member[];
  const href = (view: string, listPage = 1) => `/admin/sourcing?queue=${view}&page=${listPage}`;
  const message = params.result === "assigned" ? "Sourcing owner saved." :
    params.result === "invited" ? "Workshop invitations sent." :
    params.result === "already-sent" ? "These workshops already received the RFQ." : null;

  const summary = (item: Item) => ({
    owner: workspaceOwner(item.assigned_to, actor, members),
    status: <WorkspaceStatus tone={item.status === "Pending" ? "attention" : item.status === "quotes_ready" ? "complete" : "neutral"}>{statuses[item.status] ?? item.status}</WorkspaceStatus>,
    nextAction: ({
      Pending: "Check approval with Master Admin",
      Approved: "Review requirements and eligible workshops",
      Distributed: "Follow up on workshop bids",
      quotes_ready: "Track quote review",
    } as Record<string, string>)[item.status] ?? "Open RFQ",
  });
  return (
    <PortalShell title="Workshop & Sourcing" sidebarTitle={staff.access.master ? "Master Admin" : "RKISPro Staff"} role="admin" userId={actor}
      showNotifications={staff.access.master} links={staffWorkspaceLinks(staff.access)}>
      <nav aria-label="Sourcing queues" className="workspace-filters">
        <Link href="/admin/sourcing/workshops" className="rounded-lg border border-line bg-white px-3 py-2 text-sm">Workshop verification</Link>
        {Object.entries(queues).filter(([key]) => canAssign || key === "mine" || key === "bids").map(([key, label]) => (
          <Link key={key} href={href(key)} aria-current={queue === key ? "page" : undefined}
            className="workspace-filter">{label}</Link>
        ))}
      </nav>
      {message && <WorkspaceNotice>{message}</WorkspaceNotice>}
      {params.result === "error" && <WorkspaceNotice error>The update could not be saved. Check ownership, the RFQ approval and requirements, and current workshop eligibility.</WorkspaceNotice>}
      {!target ? (
        <Card className="grid gap-3">
          <h2 className="font-bold">{queues[queue]}</h2>
          {items.length === 0 && <p className="text-sm text-muted">No RFQs in this queue.</p>}
          {items.slice(0, 30).map((item) => (
            <WorkQueueRow key={item.id} href={`${href(queue, page)}&item=${item.id}`}
              title={item.project_title}
              context={<>{item.service_type} · {item.location} · Required by {item.deadline}</>}
              {...summary(item)}
            />
          ))}
          <nav aria-label="Sourcing pages" className="flex flex-wrap gap-2">
            {page > 1 && <Button variant="secondary" href={href(queue, page - 1)}>Previous</Button>}
            {items.length > 30 && page < 1000 && <Button variant="secondary" href={href(queue, page + 1)}>Next</Button>}
          </nav>
        </Card>
      ) : !detail ? (
        <Card><p className="text-sm text-muted">This RFQ is no longer available in your sourcing queue.</p></Card>
      ) : (
        <>
          <div><Button href={href(queue, page)} variant="secondary">Back to queue</Button></div>
          <Card className="grid gap-3">
            <div>
              <h2 className="break-words text-xl font-bold">{detail.project_title}</h2>
              <p className="text-sm text-muted">{detail.service_type} · {detail.location} · {statuses[detail.status]}</p>
              <p className="text-sm text-muted">Required by <time dateTime={detail.deadline}>{detail.deadline}</time></p>
            </div>
            <WorkSummary {...summary(detail)} />
            <p className="whitespace-pre-wrap break-words text-sm">{detail.description}</p>
            <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm"><strong>Commercial handoff</strong><br />{detail.note}</p>
            <div className="flex flex-wrap gap-2">
              {detail.drawing_urls.filter((file) => file.startsWith(privateFilePrefix) && privateFileKeyPattern.test(file.slice(privateFilePrefix.length)))
                .map((file, index) => <a key={file} className="btn-secondary" href={file} target="_blank" rel="noreferrer">Open drawing {index + 1}</a>)}
            </div>
            {canAssign && (
              <form action={changeSourcing} className="workspace-owner">
                <SourcingFields item={detail.id} queue={queue} action="assign" />
                <label className="grid gap-1 text-sm font-semibold">Sourcing owner
                  <select name="owner" defaultValue={detail.assigned_to ?? "none"} className="ui-control w-full">
                    <option value="none">Unassigned</option>
                    {detail.assigned_to && !members.some((member) => member.id === detail.assigned_to) &&
                      <option value={detail.assigned_to} disabled>Outside sourcing roster</option>}
                    {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                  </select>
                </label>
                <Button type="submit" variant="secondary">Save owner</Button>
              </form>
            )}
          </Card>
          <Card className="grid gap-3">
            <h2 className="font-bold">Eligible workshops</h2>
            {detail.status === "Pending" ? <p className="text-sm text-muted">Master Admin must approve this RFQ before workshops can be invited.</p> :
              detail.status === "quotes_ready" ? <p className="text-sm text-muted">Quote review is already underway for this RFQ.</p> :
              !detail.minimum_badge || detail.tolerance_mm === null ? <p className="text-sm text-muted">Ask Master Admin to record the required workshop tier and tolerance.</p> : (
                <>
                  <p className="text-sm text-muted">Minimum tier: {detail.minimum_badge} · Required tolerance: {detail.tolerance_mm} mm</p>
                  <form method="get" action="/admin/sourcing" className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="item" value={detail.id} /><input type="hidden" name="queue" value={queue} />
                    <label className="grid min-w-0 gap-1 text-sm font-semibold">Find by name, city, or service
                      <input name="search" maxLength={120} defaultValue={search} className="min-h-11 rounded-lg border border-line px-3" />
                    </label>
                    <Button type="submit" variant="secondary">Search</Button>
                  </form>
                  {detail.candidates.length === 0 ? <p className="text-sm text-muted">No eligible workshops match this search.</p> : (
                    <form action={changeSourcing} className="grid gap-3">
                      <SourcingFields item={detail.id} queue={queue} action="invite" />
                      {detail.candidates.slice(0, 30).map((workshop) => (
                        <label key={workshop.id} className="flex items-start gap-3 rounded-lg border border-line p-3 text-sm">
                          <input type="checkbox" name="workshop" value={workshop.id} className="mt-1 size-4" />
                          <span><strong>{workshop.company_name}</strong><br />{workshop.location} · {workshop.verified_badge} · {workshop.tolerance_mm} mm
                            {workshop.services.length > 0 && <span className="block text-muted">{workshop.services.join(", ")}</span>}
                          </span>
                        </label>
                      ))}
                      {detail.candidates.length > 30 && <p className="text-sm text-muted">Showing the first 30 matches. Narrow the search to find another workshop.</p>}
                      <div><Button type="submit">Invite selected workshops</Button></div>
                    </form>
                  )}
                </>
              )}
          </Card>
          <Card className="grid gap-3">
            <h2 className="font-bold">Invitation progress</h2>
            {detail.invitations.length === 0 ? <p className="text-sm text-muted">No workshops invited yet.</p> : (
              <ul className="divide-y divide-line">
                {detail.invitations.map((invite) => <li key={invite.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span>{invite.company_name}</span><span className="font-semibold">{invite.status}</span></li>)}
              </ul>
            )}
          </Card>
        </>
      )}
    </PortalShell>
  );
}
