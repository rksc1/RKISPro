import { getSupabase } from "@/lib/db";
import { getAdminQueueAssignments, type AdminQueueType } from "@/services/admin-assignment-service";

export const managedQueues = {
  vendor_audit: "Workshop audits",
  quote: "Quote reviews",
  qc: "QC evidence",
  payment: "Pending transactions",
  quick_booking: "Site visits"
} satisfies Partial<Record<AdminQueueType, string>>;

export type ManagedQueue = keyof typeof managedQueues;
export const workPageSize = 30;

export function isManagedQueue(value: unknown): value is ManagedQueue {
  return typeof value === "string" && Object.hasOwn(managedQueues, value);
}

type WorkItem = { id: string; title: string; href: string };

function collect<T>(result: { data: T[] | null; error: { message: string } | null }, map: (row: T) => WorkItem) {
  if (result.error) throw new Error(result.error.message);
  return (result.data ?? []).map(map);
}

export async function getAdminWorkItems(queue: ManagedQueue, page: number) {
  const from = (page - 1) * workPageSize;
  return loadWorkItems(queue, { from, to: from + workPageSize });
}

export async function getMyAdminWork(queue: ManagedQueue, page: number, adminId: string) {
  const assignments = await getAdminQueueAssignments(adminId, queue);
  const records = [];
  for (let start = 0; start < assignments.length; start += 100) {
    records.push(...await loadWorkItems(queue, { ids: assignments.slice(start, start + 100).map((item) => item.item_id) }));
  }
  const from = (page - 1) * workPageSize;
  return records.slice(from, from + workPageSize + 1);
}

async function loadWorkItems(queue: ManagedQueue, scope: { ids: string[] } | { from: number; to: number }) {
  const db = getSupabase();
  function scoped<T extends { in: (column: "id", values: string[]) => T; range: (from: number, to: number) => T }>(query: T) {
    return "ids" in scope ? query.in("id", scope.ids) : query.range(scope.from, scope.to);
  }
  switch (queue) {
    case "vendor_audit":
      return collect(await scoped(db.from("vendors").select("id,company_name").eq("verification_status", "pending")
        .order("id")), (row) => ({ id: row.id, title: row.company_name, href: `/admin/vendors/${row.id}` }));
    case "quote":
      return collect(await scoped(db.from("vendor_quotes").select("id,marketplace_requests(project_title)").eq("status", "pending")
        .order("id")), (row) => ({
        id: row.id, title: row.marketplace_requests?.project_title ?? "Workshop quote",
        href: `/admin/quotes?status=pending#quote-${row.id}`
      }));
    case "qc":
      return collect(await scoped(db.from("project_milestones").select("id,project_id,title").eq("status", "in_review")
        .order("id")), (row) => ({
        id: row.id, title: row.title, href: `/admin/projects/${row.project_id}`
      }));
    case "payment":
      return collect(await scoped(db.from("payments").select("id,project_id,payment_type,amount").eq("status", "pending")
        .order("id")), (row) => ({
        id: row.id, title: `${row.payment_type} · ${row.amount.toLocaleString("en-IN", { style: "currency", currency: "INR" })}`,
        href: `/admin/projects/${row.project_id}/finance`
      }));
    case "quick_booking":
      return collect(await scoped(db.from("quick_bookings").select("id,title").eq("status", "pending")
        .order("id")), (row) => ({
        id: row.id, title: row.title, href: `/admin/quick-bookings/${row.id}`
      }));
  }
}
