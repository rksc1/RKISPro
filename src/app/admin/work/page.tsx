import Link from "next/link";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth/require-role";
import { getAdminDirectory, getQueueOwners } from "@/services/admin-assignment-service";
import { getAdminWorkItems, getMyAdminWork, isManagedQueue, managedQueues, workPageSize } from "@/services/admin-work-service";

export const dynamic = "force-dynamic";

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
      <nav aria-label="Work queues" className="flex flex-wrap gap-2">
        <Link href="/admin/requests" className="rounded-lg border border-line bg-white px-3 py-2 text-sm">RFQs</Link>
        {Object.entries(managedQueues).map(([key, label]) => (
          <Link key={key} href={`/admin/work?queue=${key}${view}`} aria-current={key === queue ? "page" : undefined}
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm aria-[current]:border-brand aria-[current]:bg-teal-50 aria-[current]:font-semibold">
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex gap-2">
        <Button href={`/admin/work?queue=${queue}`} variant={mine ? "secondary" : "primary"}>All work</Button>
        <Button href={`/admin/work?queue=${queue}&view=mine`} variant={mine ? "primary" : "secondary"}>My work</Button>
      </div>
      {params.assignmentResult === "saved" && <p role="status" className="ui-panel p-4 text-sm text-brand-dark">Ownership saved.</p>}
      {params.assignmentResult === "invalid" && <p role="alert" className="ui-panel p-4 text-sm text-red-800">Choose an active team member and an existing record.</p>}
      {(!assignment || params.assignmentResult === "unavailable") && <p role="alert" className="ui-panel p-4 text-sm text-red-800">Ownership is temporarily unavailable.</p>}
      <Card className="grid gap-4">
        <h2 className="text-lg font-bold">{managedQueues[queue]}</h2>
        {!records ? <p role="alert" className="text-sm text-red-800">This queue could not be loaded.</p> :
          visible.length === 0 && <p className="text-sm text-muted">{mine ? "No assigned items on this page." : "No items on this page."}</p>}
        {visible.map((item) => {
          const ownerId = assignment?.owners.get(item.id);
          const owner = assignment?.admins.find((admin) => admin.id === ownerId);
          return (
            <div key={item.id} className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2 sm:items-center">
              <div className="grid gap-1">
                <Link href={item.href} className="break-words font-semibold text-brand-dark underline">{item.title}</Link>
                <Link href={`/admin/work/history?queue=${queue}&item=${item.id}`} className="text-sm text-brand-dark underline">Ownership history</Link>
              </div>
              {assignment && (
                <form action="/api/admin/assignments" method="post" className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="queueType" value={queue} />
                  <input type="hidden" name="itemId" value={item.id} />
                  <input type="hidden" name="page" value={page} />
                  {mine && <input type="hidden" name="view" value="mine" />}
                  <label className="grid min-w-0 gap-1 text-sm font-semibold">
                    Owner · {owner?.name ?? (ownerId ? "Inactive team member" : "Unassigned")}
                    <select name="assignedTo" defaultValue={owner?.id ?? "unassigned"} className="min-h-11 max-w-full rounded-md border border-line bg-white px-3 text-sm">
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
