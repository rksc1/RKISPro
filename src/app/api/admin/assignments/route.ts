import { NextResponse, type NextRequest } from "next/server";
import { getAdminFromCookie } from "@/lib/auth";
import { assignAdminQueueItem, type AdminQueueType } from "@/services/admin-assignment-service";

const queueTypes = new Set<AdminQueueType>(["rfq", "vendor_audit", "quote", "qc", "payment", "quick_booking"]);

export async function POST(request: NextRequest) {
  const admin = await getAdminFromCookie();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData();
  const queueType = String(form.get("queueType") ?? "") as AdminQueueType;
  const itemId = String(form.get("itemId") ?? "");
  const assignedTo = String(form.get("assignedTo") ?? "");
  const returnTo = String(form.get("returnTo") ?? "/admin/dashboard");
  const safeReturnTo = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/admin/dashboard";

  if (!queueTypes.has(queueType) || !itemId || !assignedTo) {
    return NextResponse.json({ error: "Queue type, item and assignee are required." }, { status: 400 });
  }

  try {
    await assignAdminQueueItem({ queueType, itemId, assignedTo, assignedBy: admin.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Assignment failed" }, { status: 500 });
  }

  return NextResponse.redirect(new URL(safeReturnTo, request.url), 303);
}
