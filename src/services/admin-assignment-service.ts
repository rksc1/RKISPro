import { getSupabase } from "@/lib/db";
import { getProfileById } from "@/services/auth-service";

export type AdminQueueType = "rfq" | "vendor_audit" | "quote" | "qc" | "payment" | "quick_booking";

export async function getQueueOwnerHistory(queue: AdminQueueType, id: string) {
  const db = getSupabase();
  const { data, error } = await db.from("admin_queue_assignment_history")
    .select("previous_owner,new_owner,changed_by,changed_at,id")
    .eq("queue_type", queue).eq("item_id", id).order("id", { ascending: false }).limit(20);
  if (error) throw new Error(error.message);
  const ids = [...new Set((data ?? []).flatMap((row) => [row.previous_owner, row.new_owner, row.changed_by])
    .filter((value): value is string => value !== null))];
  if (ids.length === 0) return [];
  const admins = await db.from("admins").select("id,name").in("id", ids);
  if (admins.error) throw new Error(admins.error.message);
  const names = new Map((admins.data ?? []).map((admin) => [admin.id, admin.name]));
  return (data ?? []).map((row) => ({
    id: row.id,
    from: row.previous_owner ? names.get(row.previous_owner) ?? "Former team member" : "Unassigned",
    to: row.new_owner ? names.get(row.new_owner) ?? "Former team member" : "Unassigned",
    actor: names.get(row.changed_by) ?? "Former team member",
    when: row.changed_at
  }));
}

export type AdminDirectoryEntry = {
  id: string;
  name: string;
  email: string;
};

export async function getAdminDirectory() {
  const { data, error } = await getSupabase()
    .from("admins")
    .select("id,name,email,auth_user_id")
    .not("auth_user_id", "is", null)
    .order("name");
  if (error) throw new Error(error.message);
  const checked = await Promise.all((data ?? []).map(async (admin) => {
    const profile = admin.auth_user_id ? await getProfileById(admin.auth_user_id) : null;
    return profile?.role === "admin" && profile.status === "active"
      ? { id: admin.id, name: admin.name, email: admin.email } : null;
  }));
  return checked.filter((admin): admin is AdminDirectoryEntry => admin !== null);
}

export async function assignAdminQueueItem(input: {
  queueType: AdminQueueType;
  itemId: string;
  assignedTo: string | null;
  assignedBy: string;
}) {
  const { data, error } = await getSupabase().rpc("set_admin_queue_owner", {
    kind: input.queueType, target: input.itemId, owner: input.assignedTo, actor: input.assignedBy
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function getQueueOwners(queueType: AdminQueueType, ids: string[]) {
  const owners = new Map<string, string>();
  for (let start = 0; start < ids.length; start += 100) {
    const { data, error } = await getSupabase().from("admin_queue_assignments")
      .select("item_id,assigned_to").eq("queue_type", queueType).in("item_id", ids.slice(start, start + 100));
    if (error) throw new Error(error.message);
    for (const row of data ?? []) owners.set(row.item_id, row.assigned_to);
  }
  return owners;
}

export async function getAdminQueueAssignments(adminId: string, queueType?: AdminQueueType) {
  let query = getSupabase()
    .from("admin_queue_assignments")
    .select("id,queue_type,item_id,assigned_to,updated_at")
    .eq("assigned_to", adminId);
  if (queueType) query = query.eq("queue_type", queueType);
  const { data, error } = await query.order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getAssignedRfqs(adminId: string) {
  const assignments = await getAdminQueueAssignments(adminId, "rfq");
  const records = [];
  for (let start = 0; start < assignments.length; start += 100) {
    const { data, error } = await getSupabase().from("marketplace_requests")
      .select("id,project_title,status")
      .in("id", assignments.slice(start, start + 100).map((assignment) => assignment.item_id))
      .neq("status", "Rejected");
    if (error) throw new Error(error.message);
    records.push(...(data ?? []));
  }
  const byId = new Map(records.map((record) => [record.id, record]));
  return assignments.flatMap((assignment) => {
    const record = byId.get(assignment.item_id);
    return record ? [record] : [];
  });
}
