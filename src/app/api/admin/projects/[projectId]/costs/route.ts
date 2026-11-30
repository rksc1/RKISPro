import { NextResponse } from "next/server";
import { getAdminFromCookie } from "@/lib/auth";
import { getSupabase } from "@/lib/db";

export async function POST(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const admin = await getAdminFromCookie();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await params;
  const form = await request.formData();
  const amount = Number(form.get("amount"));
  const reference = String(form.get("reference") ?? "").trim();
  if (!reference || !Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Invalid cost" }, { status: 400 });
  const { error } = await getSupabase().rpc("record_project_cost", {
    pid: projectId, kind: String(form.get("category")), ref: reference, amt: amount, aid: admin.id
  });
  if (error) return NextResponse.json({ error: "Check the category, amount and voucher reference" }, { status: 409 });
  return NextResponse.redirect(new URL("/admin/projects/" + projectId + "/finance", request.url), 303);
}

