import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getStaffFromCookie } from "@/lib/auth";
import { staffWorkspaceLinks } from "@/lib/auth/staff-access";
import { getSupabase } from "@/lib/db";
import { privateFileKeyPattern, privateFilePrefix } from "@/lib/private-storage";

const queues = {
  mine: "My work", unassigned: "Unassigned", overdue: "Overdue",
  waiting: "Waiting on buyer", ready: "Ready for sourcing", all: "All intake"
} as const;
const states = { in_review: "In review", waiting_on_buyer: "Waiting on buyer", ready_for_sourcing: "Ready for sourcing" } as const;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Rfq = {
  id: string; project_title: string; service_type: string; location: string; status: string; created_at: string;
  assigned_to: string | null; state: keyof typeof states; description: string | null; drawing_urls: string[] | null; note: string | null;
};
type Assignee = { id: string; name: string };

async function updateRfq(form: FormData) {
  "use server";
  const staff = await getStaffFromCookie();
  if (!staff || (!staff.access.master && !staff.access.departments.commercial)) redirect("/admin/staff");
  const target = String(form.get("item") ?? "");
  if (!uuid.test(target)) redirect("/admin/commercial");
  const action = String(form.get("action") ?? "");
  const value = String(form.get("value") ?? "");
  const note = String(form.get("note") ?? "");
  const queue = String(form.get("queue") ?? "");
  const query = new URLSearchParams({ item: target, queue: Object.hasOwn(queues, queue) ? queue : "mine" });
  if ((action === "review" && Object.hasOwn(states, value) && note.trim().length >= 1 && note.trim().length <= 1000)
    || (action === "assign" && (value === "none" || uuid.test(value)))) {
    const { data, error } = await getSupabase().rpc("commercial_rfq_change", {
      actor: staff.session.id, target, action, value: value === "none" ? null : value, note
    });
    query.set("result", data && !error ? "saved" : "error");
  } else query.set("result", "error");
  redirect(`/admin/commercial?${query}`);
}

export default async function CommercialWorkspace({ searchParams }: {
  searchParams: Promise<{ queue?: string; item?: string; page?: string; result?: string }>;
}) {
  const staff = await getStaffFromCookie();
  if (!staff) redirect("/auth?mode=login");
  const level = staff.access.departments.commercial;
  if (!staff.access.master && !level) redirect("/admin/staff");
  const canAssign = staff.access.master || level === "lead";
  const params = await searchParams;
  const queue = params.queue && Object.hasOwn(queues, params.queue) ? params.queue as keyof typeof queues : "mine";
  const permittedQueue = !canAssign && (queue === "all" || queue === "unassigned") ? "mine" : queue;
  const target = params.item ?? null;
  if (target && !uuid.test(target)) notFound();
  const requestedPage = Number(params.page);
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000 ? requestedPage : 1;
  const db = getSupabase();
  const [records, roster] = await Promise.all([
    db.rpc("commercial_rfqs", {
      actor: staff.session.id, queue: target ? "all" : permittedQueue, target, page_offset: target ? 0 : (page - 1) * 30
    }),
    canAssign ? db.rpc("commercial_staff", { actor: staff.session.id }) : null
  ]);
  if (records.error || roster?.error) throw new Error("Unable to load the commercial workspace");
  const rfqs = (records.data ?? []) as unknown as Rfq[];
  const assignees = (roster?.data ?? []) as unknown as Assignee[];
  const detail = target ? rfqs[0] : undefined;
  const href = (filter: string, listPage = 1) => `/admin/commercial?queue=${filter}&page=${listPage}`;

  return (
    <PortalShell title="Customer & Commercial" sidebarTitle="RKISPro Staff" role="admin" userId={staff.session.id} showNotifications={staff.access.master}
      links={staffWorkspaceLinks(staff.access)}>
      <nav aria-label="Commercial queues" className="flex flex-wrap gap-2">
        {Object.entries(queues).filter(([key]) => canAssign || (key !== "all" && key !== "unassigned")).map(([key, label]) => (
          <Link key={key} href={href(key)} aria-current={!target && permittedQueue === key ? "page" : undefined}
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm aria-[current]:border-brand aria-[current]:bg-teal-50 aria-[current]:font-semibold">{label}</Link>
        ))}
      </nav>
      {params.result === "saved" && <p className="ui-panel p-4 text-sm" role="status">RFQ updated.</p>}
      {params.result === "error" && <p className="ui-panel p-4 text-sm text-red-800" role="alert">The update could not be saved. Confirm the RFQ is open and your access is current.</p>}
      {target ? (
        <>
          <div><Button href={href(permittedQueue)} variant="secondary">Back to queue</Button></div>
          {!detail ? <Card><p className="text-sm text-muted">This RFQ is no longer in your active intake queue.</p></Card> : (
            <Card className="grid gap-4">
              <div>
                <h2 className="break-words text-xl font-bold">{detail.project_title}</h2>
                <p className="text-sm text-muted">{detail.service_type} · {detail.location} · {states[detail.state]}</p>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm">{detail.description}</p>
              <div className="flex flex-wrap gap-2">
                {detail.drawing_urls?.filter((file) => file.startsWith(privateFilePrefix) && privateFileKeyPattern.test(file.slice(privateFilePrefix.length)))
                  .map((file, index) => <a className="btn-secondary" key={file} href={file} target="_blank" rel="noreferrer">Open drawing {index + 1}</a>)}
              </div>
              {detail.note && <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm"><strong>Latest review</strong><br />{detail.note}</p>}
              {canAssign && (
                <form action={updateRfq} className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
                  <input type="hidden" name="action" value="assign" /><input type="hidden" name="item" value={detail.id} />
                  <input type="hidden" name="queue" value={permittedQueue} />
                  <label className="grid gap-1 text-sm font-semibold">Owner
                    <select name="value" defaultValue={detail.assigned_to ?? "none"} className="min-h-11 max-w-full rounded-lg border border-line px-3">
                      <option value="none">Unassigned</option>
                      {detail.assigned_to && !assignees.some((member) => member.id === detail.assigned_to) &&
                        <option value={detail.assigned_to} disabled>Outside commercial roster</option>}
                      {assignees.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                    </select>
                  </label>
                  <Button type="submit" variant="secondary">Save owner</Button>
                </form>
              )}
              <form action={updateRfq} className="grid gap-3 border-t border-line pt-3">
                <input type="hidden" name="action" value="review" /><input type="hidden" name="item" value={detail.id} />
                <input type="hidden" name="queue" value={permittedQueue} />
                <label className="grid gap-1 text-sm font-semibold">Intake status
                  <select name="value" defaultValue={detail.state} className="min-h-11 rounded-lg border border-line px-3">
                    {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-semibold">Review note
                  <textarea name="note" required maxLength={1000} rows={3} placeholder="Buyer follow-up, missing details, or sourcing instructions" className="rounded-lg border border-line p-3" />
                </label>
                <div><Button type="submit">Save review</Button></div>
                <p className="text-xs text-muted">Ready for sourcing sends this RFQ and review note to the sourcing intake queue. Workshop invitations require an approved RFQ.</p>
              </form>
            </Card>
          )}
        </>
      ) : (
        <Card className="grid gap-3">
          <h2 className="font-bold">{queues[permittedQueue]}</h2>
          {rfqs.length === 0 && <p className="text-sm text-muted">No RFQs in this queue.</p>}
          {rfqs.slice(0, 30).map((rfq) => (
            <Link key={rfq.id} href={`${href(permittedQueue, page)}&item=${rfq.id}`}
              className="grid gap-1 rounded-lg border border-line p-3 hover:border-brand sm:grid-cols-[1fr_auto]">
              <span className="break-words font-semibold">{rfq.project_title}<small className="mt-1 block font-normal text-muted">{rfq.service_type} · {rfq.location}</small></span>
              <span className="text-sm text-brand-dark">{states[rfq.state]} · {rfq.assigned_to === staff.session.id ? "Assigned to you" : assignees.find((member) => member.id === rfq.assigned_to)?.name ?? (rfq.assigned_to ? "Assigned" : "Unassigned")}</span>
            </Link>
          ))}
          <nav aria-label="RFQ pages" className="flex flex-wrap gap-2">
            {page > 1 && <Button variant="secondary" href={href(permittedQueue, page - 1)}>Previous</Button>}
            {rfqs.length > 30 && page < 1000 && <Button variant="secondary" href={href(permittedQueue, page + 1)}>Next</Button>}
          </nav>
        </Card>
      )}
    </PortalShell>
  );
}
