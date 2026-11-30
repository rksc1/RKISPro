import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { error } = await getSupabase().from("projects").select("id").limit(1);
    if (!error) return NextResponse.json({ ready: true });
  } catch {
    // A missing credential or unavailable database has the same public health status.
  }
  return NextResponse.json({ ready: false }, { status: 503 });
}
