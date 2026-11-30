import { getSupabase } from "@/lib/db";

export type AdminQueueType = "rfq" | "vendor_audit" | "quote" | "qc" | "payment" | "quick_booking";

export type AdminDirectoryEntry = {
  id: string;
  name: string;
  email: string;
};

export async function getAdminDirectory() {
  const { data, error } = await getSupabase()
    .from("admins")
    .select("id,name,email")
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminDirectoryEntry[];
}

export async function assignAdminQueueItem(input: {
  queueType: AdminQueueType;
  itemId: string;
  assignedTo: string;
  assignedBy: string;
}) {
  const { data, error } = await getSupabase()
    .from("admin_queue_assignments")
    .upsert({
      queue_type: input.queueType,
      item_id: input.itemId,
      assigned_to: input.assignedTo,
      assigned_by: input.assignedBy,
      updated_at: new Date().toISOString()
    }, { onConflict: "queue_type,item_id" })
    .select("id,queue_type,item_id,assigned_to")
    .single();
  if (error) throw new Error(error.message);
  return data;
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
