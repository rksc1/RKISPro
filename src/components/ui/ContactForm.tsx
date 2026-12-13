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
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/contact", { method: "POST", body: new FormData(form) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage({ type: "error", text: payload?.error ?? "We could not send the enquiry." });
        return;
      }
      form.reset();
      setMessage({ type: "success", text: payload?.message ?? "Your enquiry was sent." });
    } catch {
      setMessage({ type: "error", text: "Connection interrupted. Please retry or email procurement@rkispro.com." });
    } finally {
      setBusy(false);
    }
  }

  return <form className="grid min-w-0 gap-4" onSubmit={submit} aria-busy={busy}>
    {message && <p role={message.type === "success" ? "status" : "alert"} className={`ui-feedback-${message.type}`}>{message.text}</p>}
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
      <Input label="Your Name" name="name" className="min-w-0" autoComplete="name" placeholder="e.g. Rajesh Sharma" required />
      <Input label="Enterprise / Company Name" name="company" className="min-w-0" autoComplete="organization" placeholder="e.g. Precision Engineering Ltd" required />
    </div>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
      <Input label="Business Email" name="email" type="email" className="min-w-0" autoComplete="email" placeholder="you@company.com" required />
      <Input label="Mobile / WhatsApp Number" name="phone" type="tel" className="min-w-0" autoComplete="tel" placeholder="+91 98XXX XXXXX" required />
    </div>
    <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 text-sm font-semibold text-slate-700" htmlFor="inquiryType">Requirement Type
      <select id="inquiryType" name="inquiryType" className="ui-control min-w-0 w-full font-normal">
        <option value="rfq">CAD Drawing / RFQ Bidding</option>
        <option value="breakdown">Factory Breakdown Support</option>
        <option value="vendor_audit">Machine Shop Partner Application</option>
        <option value="billing">Invoice / Payment Query</option>
      </select>
    </label>
    <Textarea label="Technical Specifications / Part Details" name="message" className="min-w-0" rows={4} placeholder="Mention material grade, quantity, tolerances, and plant location..." required />
    <div className="rounded-lg border border-[var(--ui-paper-line)] bg-[var(--ui-forest-soft)] p-3 text-sm text-[var(--ui-forest)]">CAD files and proprietary drawings are covered under mutual NDA terms.</div>
    <Button type="submit" disabled={busy} className="w-full py-3.5 text-sm font-bold mt-2">{busy ? "Sending enquiry..." : "Send enquiry to operations"}</Button>
  </form>;
}
