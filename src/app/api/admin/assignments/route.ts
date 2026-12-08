import { NextResponse, type NextRequest } from "next/server";
import { getAdminFromCookie } from "@/lib/auth";
import { assignAdminQueueItem, type AdminQueueType } from "@/services/admin-assignment-service";
import { isManagedQueue } from "@/services/admin-work-service";

const queueTypes = new Set<AdminQueueType>(["rfq", "vendor_audit", "quote", "qc", "payment", "quick_booking"]);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const admin = await getAdminFromCookie();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const queueType = String(form?.get("queueType") ?? "") as AdminQueueType;
  const itemId = String(form?.get("itemId") ?? "");
  const assignedTo = String(form?.get("assignedTo") ?? "");
  const destination = new URL(queueType === "rfq" ? "/admin/requests" : "/admin/work", request.url);
  if (isManagedQueue(queueType)) {
    destination.searchParams.set("queue", queueType);
    const page = form?.get("page");
    if (typeof page === "string" && /^\d{1,4}$/.test(page)) destination.searchParams.set("page", page);
    if (form?.get("view") === "mine") destination.searchParams.set("view", "mine");
  }
  if (queueType === "rfq") {
    for (const key of ["status", "location", "serviceType", "ownership"]) {
      const value = form?.get(key);
      if (typeof value === "string" && value.length <= 120) destination.searchParams.set(key, value);
    }
    if (uuid.test(itemId)) destination.hash = `rfq-${itemId}`;
  }

  try {
    const valid = queueTypes.has(queueType) && uuid.test(itemId) && (assignedTo === "unassigned" || uuid.test(assignedTo));
    const saved = valid && await assignAdminQueueItem({
      queueType, itemId, assignedTo: assignedTo === "unassigned" ? null : assignedTo, assignedBy: admin.id
    });
    destination.searchParams.set("assignmentResult", saved ? "saved" : "invalid");
  } catch (error) {
    console.error("Failed to update admin queue ownership", error);
    destination.searchParams.set("assignmentResult", "unavailable");
  }

  return NextResponse.redirect(destination, 303);
}
