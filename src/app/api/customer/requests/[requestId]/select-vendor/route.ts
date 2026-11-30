import { NextResponse, type NextRequest } from "next/server";
import { getCustomerFromCookie } from "@/lib/auth";
import { awardProject } from "@/services/project-service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ requestId: string }> }
) {
  const customer = await getCustomerFromCookie();

  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const quoteId = String(formData.get("quoteId") ?? "");

  if (!quoteId) {
    return NextResponse.json({ error: "Quote is required" }, { status: 400 });
  }

  try {
    const { requestId } = await params;
    await awardProject({ customerId: customer.id, requestId, quoteId, expected: Number(formData.get("buyerAmount")) });
    return NextResponse.redirect(new URL("/customer/projects", request.url), 303);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Project award failed" }, { status: 400 });
  }
}
