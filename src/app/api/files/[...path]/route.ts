import { NextResponse } from "next/server";
import { getCurrentSessionFromCookie } from "@/lib/auth";
import { getSupabase } from "@/lib/db";
import { privateDownloadUrl, privateFileKeyPattern, privateFilePrefix } from "@/lib/private-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const session = await getCurrentSessionFromCookie();
  const key = (await params).path.join("/");
  if (!session || !privateFileKeyPattern.test(key)) return new Response(null, { status: 404 });
  const { data: allowed, error } = await getSupabase().rpc("can_read_private_file", {
    file_ref: privateFilePrefix + key, actor_role: session.role, actor_id: session.id
  });
  if (error) return new Response(null, { status: 503 });
  if (!allowed) return new Response(null, { status: 404 });
  return NextResponse.redirect(await privateDownloadUrl(key), {
    status: 307, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" }
  });
}
