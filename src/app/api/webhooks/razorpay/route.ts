import { NextResponse, type NextRequest } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { getSupabase } from "@/lib/db";

export async function POST(request: NextRequest) {
  const signature = request.headers.get("x-razorpay-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const rawBody = await request.text();

  try {
    const isValid = verifyRazorpayWebhookSignature(rawBody, signature);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }
  } catch (error) {
    console.error("Webhook signature verification error:", error);
    return NextResponse.json({ error: "Webhook verification failed" }, { status: 500 });
  }

  try {
    const body = JSON.parse(rawBody);
    const { data, error } = await getSupabase().rpc("apply_gateway_event", { event_id: request.headers.get("x-razorpay-event-id") ?? "", body });
    if (error || data === "unmatched" || data === "mismatch") return NextResponse.json({ received: false }, { status: 503 });
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Invalid gateway event" }, { status: 400 });
  }
}
