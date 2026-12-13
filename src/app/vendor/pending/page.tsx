import Link from "next/link";
import { Clock3, ShieldCheck } from "lucide-react";
import { AuthBackground } from "@/components/ui/AuthBackground";

export default function VendorPendingPage() {
  return (
    <AuthBackground>
      <div className="onboarding-card max-w-xl text-center">
        <div className="onboarding-icon mx-auto size-12">
          <Clock3 className="size-8" />
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight">Vendor account under review</h1>
        <p className="mt-3 text-sm leading-6 onboarding-muted">
          Your vendor account is under review by RKISPro admin team. You will be able to access RFQs and submit quotations after approval.
        </p>
        <div className="mt-6 rounded-lg border border-[var(--ui-paper-line)] bg-[var(--ui-paper)] p-4 text-left text-sm leading-6 onboarding-muted">
          <div className="flex gap-2 font-semibold text-[var(--ui-forest)]">
            <ShieldCheck className="mt-0.5 size-4" />
            Approval unlocks RFQs, quotations, invoices, milestones, and payout tracking.
          </div>
        </div>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link className="btn-primary" href="/auth?mode=login">
            Go to login
          </Link>
          <Link className="btn-secondary" href="/">
            Back to home
          </Link>
        </div>
      </div>
    </AuthBackground>
  );
}
