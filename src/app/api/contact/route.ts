import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/send-email";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character] ?? character);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const name = text(form.get("name"));
  const company = text(form.get("company"));
  const email = text(form.get("email")).toLowerCase();
  const phone = text(form.get("phone"));
  const inquiryType = text(form.get("inquiryType"));
  const message = text(form.get("message"));

  if (!name || !company || !email || !phone || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please complete your name, company, email, phone and requirement details." }, { status: 400 });
  }

  const result = await sendEmail({
    to: "procurement@rkispro.com",
    subject: `RKISPro contact enquiry: ${inquiryType || "general"}`,
    html: `<h2>New RKISPro operations enquiry</h2>
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Company:</strong> ${escapeHtml(company)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(phone)}</p>
      <p><strong>Type:</strong> ${escapeHtml(inquiryType)}</p>
      <p><strong>Requirement:</strong></p><p>${escapeHtml(message).replaceAll("\n", "<br />")}</p>`
  });

  if ("error" in result && result.error) {
    return NextResponse.json({ error: "We could not send the enquiry. Please email procurement@rkispro.com." }, { status: 502 });
  }

  return NextResponse.json({ message: "Your enquiry was sent to the RKISPro operations desk." });
}
