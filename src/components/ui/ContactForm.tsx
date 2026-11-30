"use client";

import { useState, type FormEvent } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";

export function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/contact", { method: "POST", body: new FormData(event.currentTarget) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage({ type: "error", text: payload?.error ?? "We could not send the enquiry." });
        return;
      }
      event.currentTarget.reset();
      setMessage({ type: "success", text: payload?.message ?? "Your enquiry was sent." });
    } catch {
      setMessage({ type: "error", text: "Connection interrupted. Please retry or email procurement@rkispro.com." });
    } finally {
      setBusy(false);
    }
  }

  return <form className="grid min-w-0 gap-4" onSubmit={submit} aria-busy={busy}>
    {message && <p role="status" className={`rounded-xl border p-3 text-sm ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{message.text}</p>}
    <div className="grid sm:grid-cols-2 gap-4">
      <Input label="Your Name" name="name" placeholder="e.g. Rajesh Sharma" required />
      <Input label="Enterprise / Company Name" name="company" placeholder="e.g. Precision Engineering Ltd" required />
    </div>
    <div className="grid sm:grid-cols-2 gap-4">
      <Input label="Business Email" name="email" type="email" placeholder="you@company.com" required />
      <Input label="Mobile / WhatsApp Number" name="phone" type="tel" placeholder="+91 98XXX XXXXX" required />
    </div>
    <label className="grid gap-1.5 text-sm font-semibold text-slate-700" htmlFor="inquiryType">Requirement Type
      <select id="inquiryType" name="inquiryType" className="min-w-0 w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-teal-600">
        <option value="rfq">CAD Drawing / RFQ Bidding</option>
        <option value="breakdown">Factory Breakdown Support</option>
        <option value="vendor_audit">Machine Shop Partner Application</option>
        <option value="billing">Invoice / Payment Query</option>
      </select>
    </label>
    <Textarea label="Technical Specifications / Part Details" name="message" rows={4} placeholder="Mention material grade, quantity, tolerances, and plant location..." required />
    <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 text-[11px] text-teal-800">CAD files and proprietary drawings are covered under mutual NDA terms.</div>
    <Button type="submit" disabled={busy} className="w-full py-3.5 text-sm font-bold mt-2">{busy ? "Sending enquiry..." : "Send enquiry to operations"}</Button>
  </form>;
}
