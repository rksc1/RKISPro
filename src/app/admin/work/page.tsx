import Link from "next/link";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { WorkSummary, WorkspaceNotice, WorkspaceStatus } from "@/components/ui/WorkspaceQueue";
import { requireRole } from "@/lib/auth/require-role";
import { getAdminDirectory, getQueueOwners } from "@/services/admin-assignment-service";
import { getAdminWorkItems, getMyAdminWork, isManagedQueue, managedQueues, workPageSize } from "@/services/admin-work-service";

export const dynamic = "force-dynamic";

const nextActions = {
  vendor_audit: "Review the workshop audit",
  quote: "Review the workshop quote",
  qc: "Review submitted milestone evidence",
  payment: "Review the pending transaction",
  quick_booking: "Review site visit requirements",
} as const;

export default async function AdminWorkPage({ searchParams }: {
  searchParams: Promise<{ queue?: string; page?: string; view?: string; assignmentResult?: string }>;
}) {
  const admin = await requireRole("admin");
  const params = await searchParams;
  const queue = isManagedQueue(params.queue) ? params.queue : "vendor_audit";
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1000 ? requestedPage : 1;
  const mine = params.view === "mine";
  const records = await (mine ? getMyAdminWork(queue, page, admin.id) : getAdminWorkItems(queue, page)).catch(() => null);
  const visible = records?.slice(0, workPageSize) ?? [];
  const view = mine ? "&view=mine" : "";
  const assignment = await Promise.all([getAdminDirectory(), getQueueOwners(queue, visible.map((item) => item.id))])
    .then(([admins, owners]) => ({ admins, owners })).catch(() => null);

  return (
    <AdminLayout title="Assign team work">
      <nav aria-label="Work queues" className="workspace-filters">
        <Link href="/admin/requests" className="workspace-filter">RFQs</Link>
        {Object.entries(managedQueues).map(([key, label]) => (
          <Link key={key} href={`/admin/work?queue=${key}${view}`} aria-current={key === queue ? "page" : undefined}
            className="workspace-filter">
            {label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Ownership filters" className="workspace-filters">
        <Link href={`/admin/work?queue=${queue}`} className="workspace-filter" aria-current={!mine ? "page" : undefined}>All work</Link>
        <Link href={`/admin/work?queue=${queue}&view=mine`} className="workspace-filter" aria-current={mine ? "page" : undefined}>My work</Link>
      </nav>
      {params.assignmentResult === "saved" && <WorkspaceNotice>Ownership saved.</WorkspaceNotice>}
      {params.assignmentResult === "invalid" && <WorkspaceNotice error>Choose an active team member and an existing record.</WorkspaceNotice>}
      {(!assignment || params.assignmentResult === "unavailable") && <WorkspaceNotice error>Ownership is temporarily unavailable.</WorkspaceNotice>}
      <Card className="grid gap-4">
        <h2 className="text-lg font-bold">{managedQueues[queue]}</h2>
        {!records ? <p role="alert" className="text-sm text-red-800">This queue could not be loaded.</p> :
          visible.length === 0 && <p className="text-sm text-muted">{mine ? "No assigned items on this page." : "No items on this page."}</p>}
        {visible.map((item) => {
          const ownerId = assignment?.owners.get(item.id);
          const owner = assignment?.admins.find((admin) => admin.id === ownerId);
          return (
            <div key={item.id} className="workspace-row">
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <Link href={item.href} className="break-words font-semibold text-[var(--ui-forest)] underline">{item.title}</Link>
                <Link href={`/admin/work/history?queue=${queue}&item=${item.id}`} className="text-sm text-[var(--ui-forest)] underline">Ownership history</Link>
              </div>
              <WorkSummary
                owner={!assignment ? "Unavailable" : owner?.name ?? (ownerId ? "Inactive team member" : "Unassigned")}
                status={<WorkspaceStatus tone="attention">{queue === "qc" ? "In review" : "Pending"}</WorkspaceStatus>}
                nextAction={nextActions[queue]}
              />
              {assignment && (
                <form action="/api/admin/assignments" method="post" className="workspace-owner">
                  <input type="hidden" name="queueType" value={queue} />
                  <input type="hidden" name="itemId" value={item.id} />
                  <input type="hidden" name="page" value={page} />
                  {mine && <input type="hidden" name="view" value="mine" />}
                  <label className="grid min-w-0 gap-1 text-sm font-semibold">
                    Assign owner
                    <select name="assignedTo" defaultValue={owner?.id ?? "unassigned"} className="ui-control w-full">
                      <option value="unassigned">Unassigned</option>
                      {assignment.admins.map((admin) => <option key={admin.id} value={admin.id}>{admin.name} · {admin.email}</option>)}
                    </select>
                  </label>
                  <Button type="submit" variant="secondary">Save owner</Button>
                </form>
              )}
            </div>
          );
        })}
      </Card>
      <nav aria-label="Work queue pages" className="flex gap-3">
        {page > 1 && <Button variant="secondary" href={`/admin/work?queue=${queue}&page=${page - 1}${view}`}>Previous</Button>}
        {records && records.length > workPageSize && page < 1000 && <Button variant="secondary" href={`/admin/work?queue=${queue}&page=${page + 1}${view}`}>Next</Button>}
      </nav>
    </AdminLayout>
  );
}
