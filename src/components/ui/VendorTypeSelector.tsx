"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Building2, CheckCircle2, Factory, Loader2, UserRoundCog } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AuthField } from "@/components/ui/AuthField";
import { CompanyVendorForm } from "@/components/ui/CompanyVendorForm";
import { IndividualVendorForm } from "@/components/ui/IndividualVendorForm";
import type { VendorType } from "@/types/auth";

export function VendorTypeSelector() {
  const [type, setType] = useState<VendorType>("individual");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/vendor/register", { method: "POST", body: new FormData(event.currentTarget) });
      if (response.redirected) {
        window.location.assign(response.url);
        return;
      }
      const payload = await response.json().catch(() => null);
      setError(payload?.error ?? "Registration could not be completed. Review the details and try again.");
    } catch {
      setError("Connection interrupted. Your entries are still here. Check your connection and retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5" action="/api/vendor/register" method="post" encType="multipart/form-data" onSubmit={submit} aria-busy={submitting}>
      {error && <p role="alert" className="ui-feedback-error">{error}</p>}
      <div className="grid gap-3">
        <p className="text-sm font-semibold">Register as</p>
        <div className="grid gap-3 md:grid-cols-2">
          <VendorTypeButton
            active={type === "individual"}
            description="For welders, mechanics, repair workers, installers, electricians, technicians."
            icon={<UserRoundCog className="size-5" />}
            label="Individual Professional"
            onClick={() => setType("individual")}
          />
          <VendorTypeButton
            active={type === "company"}
            description="For fabrication workshops, machine shops, manufacturers, contractors."
            icon={<Factory className="size-5" />}
            label="Company / Workshop"
            onClick={() => setType("company")}
          />
        </div>
      </div>

      <input name="vendorType" type="hidden" value={type} />

      <div className="min-w-0 rounded-xl border border-[var(--ui-paper-line)] bg-[var(--ui-paper)] p-3 sm:p-4">
        {type === "individual" ? <IndividualVendorForm /> : <CompanyVendorForm />}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <AuthField label="Phone number" name="phone" required />
        <AuthField label="Email" name="email" type="email" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <AuthField label="PAN number (optional)" name="panNumber" />
        <AuthField label="Password" name="password" type="password" minLength={8} required />
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-[var(--ui-paper-line)] p-4 text-sm leading-6">
        <input className="mt-1 size-4 shrink-0 accent-[var(--ui-forest)]" name="agreementAccepted" type="checkbox" required />
        <span>
          I agree to Vendor Agreement, Terms of Service, Privacy Policy, and Marketplace Policies.
        </span>
      </label>

      <Button disabled={submitting} type="submit">
        {submitting ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
        Submit Vendor Profile
      </Button>

      <div className="onboarding-muted flex items-start gap-2 text-sm">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--ui-forest)]" />
        Vendor account status will remain pending until RKISPro admin approval.
      </div>
    </form>
  );
}

function VendorTypeButton({
  active,
  label,
  description,
  icon,
  onClick
}: {
  active: boolean;
  label: string;
  description: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className={`min-w-0 rounded-lg border p-3 text-left transition-colors sm:p-4 ${active ? "border-[var(--ui-forest)] bg-[var(--ui-forest-soft)] ring-1 ring-inset ring-[var(--ui-forest)]" : "border-[var(--ui-paper-line)] bg-white hover:border-[var(--ui-forest)]"}`}
      aria-pressed={active}
      onClick={onClick}
      type="button"
    >
      <div className="flex items-start gap-3">
        <div className="onboarding-icon size-9">
          {active ? <Building2 className="size-5" /> : icon}
        </div>
        <div>
          <strong>{label}</strong>
          <p className="onboarding-muted mt-1 text-sm leading-5">{description}</p>
        </div>
      </div>
    </button>
  );
}
