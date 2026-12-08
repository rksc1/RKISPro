import { NextResponse } from "next/server";
import { getCurrentSessionFromCookie, getStaffFromCookie } from "@/lib/auth";
import { getSupabase } from "@/lib/db";
import { privateDownloadUrl, privateFileKeyPattern, privateFilePrefix } from "@/lib/private-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const key = (await params).path.join("/");
  if (!privateFileKeyPattern.test(key)) return new Response(null, { status: 404 });
  const session = await getCurrentSessionFromCookie();
  const staff = session ? null : await getStaffFromCookie();
  if (!session && !staff) return new Response(null, { status: 404 });
  const db = getSupabase();
  const file_ref = privateFilePrefix + key;
  const checks = session ? [await db.rpc("can_read_private_file", {
    file_ref, actor_role: session.role, actor_id: session.id
  })] : await Promise.all([
    ...(staff?.access.departments.commercial ? [db.rpc("commercial_can_read_file", { file_ref, actor: staff.session.id })] : []),
    ...(staff?.access.departments.sourcing ? [db.rpc("sourcing_can_read_file", { file_ref, actor: staff.session.id })] : []),
    ...(staff?.access.departments.operations ? [db.rpc("operations_can_read_file", { file_ref, actor: staff.session.id })] : []),
    ...(staff?.access.departments.quality ? [db.rpc("quality_can_read_file", { file_ref, actor: staff.session.id })] : [])
  ]);
  if (!checks.some((check) => check.data === true && !check.error)) {
    return new Response(null, { status: checks.some((check) => check.error) ? 503 : 404 });
  }
  return NextResponse.redirect(await privateDownloadUrl(key), {
    status: 307, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" }
  });
}
