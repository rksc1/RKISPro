import { NextResponse, type NextRequest } from "next/server";
import { getCustomerFromCookie } from "@/lib/auth";
import { getSupabase } from "@/lib/db";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { getPaymentForCustomer } from "@/services/finance-service";

export async function POST(request: NextRequest) {
  const customer = await getCustomerFromCookie();
  if (!customer) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null) as {
    payment_id?: string;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  } | null;

  const paymentId = String(body?.payment_id ?? "");
  const orderId = String(body?.razorpay_order_id ?? "");
  const razorpayPaymentId = String(body?.razorpay_payment_id ?? "");
  const signature = String(body?.razorpay_signature ?? "");

  if (!paymentId || !orderId || !razorpayPaymentId || !signature) {
    return NextResponse.json({ error: "Missing Razorpay verification fields" }, { status: 400 });
  }

  const payment = await getPaymentForCustomer({ paymentId, customerId: customer.id });
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  if (payment.razorpayOrderId !== orderId) return NextResponse.json({ error: "Razorpay order mismatch" }, { status: 400 });
  if (!verifyRazorpaySignature(orderId, razorpayPaymentId, signature)) return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
  if (payment.status === "paid" && payment.razorpayPaymentId === razorpayPaymentId) return NextResponse.json({ success: true, idempotent: true });
  const { error } = await getSupabase().from("payments").update({ razorpay_status: "checkout_verified" })
    .eq("id", payment.id).eq("razorpay_order_id", orderId).eq("status", "pending");
  if (error) return NextResponse.json({ error: "Unable to acknowledge checkout" }, { status: 503 });
  return NextResponse.json({ pendingCapture: true }, { status: 202 });
}
