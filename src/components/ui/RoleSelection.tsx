import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Building2, CheckCircle2, Factory, HardHat } from "lucide-react";

const customerFeatures = [
  "Post RFQs",
  "Compare vendor quotations",
  "Manage projects",
  "Track invoices/payments",
  "Communicate with vendors"
];

const vendorFeatures = [
  "Receive RFQs",
  "Submit quotations",
  "Upload invoices",
  "Manage milestones",
  "Track payments",
  "Manage industrial services"
];

export function RoleSelection({ mode = "register" }: { mode?: "login" | "register" }) {
  const customerHref = mode === "login" ? "/auth?mode=login" : "/customer/register";
  const vendorHref = mode === "login" ? "/auth?mode=login" : "/vendor/register";

  return (
    <div className="w-full max-w-5xl">
      <div className="mx-auto max-w-3xl text-center">
        <h1 className="mt-4 text-4xl font-bold tracking-normal sm:text-5xl">Join RKISPro</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-7 onboarding-muted">
          Are you looking to hire industrial vendors or offer industrial services?
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <RoleCard
          buttonLabel="Continue as Customer"
          description="I want to post RFQs, compare quotations, and hire verified industrial vendors."
          features={customerFeatures}
          href={customerHref}
          icon={<Building2 className="size-7" />}
          title="Customer"
        />
        <RoleCard
          buttonLabel="Continue as Vendor"
          description="I want to receive RFQs, submit quotations, manage projects, and grow my industrial business."
          features={vendorFeatures}
          href={vendorHref}
          icon={<Factory className="size-7" />}
          title="Vendor / Service Provider"
        />
      </div>
    </div>
  );
}

function RoleCard({
  title,
  description,
  features,
  buttonLabel,
  href,
  icon
}: {
  title: string;
  description: string;
  features: string[];
  buttonLabel: string;
  href: string;
  icon: ReactNode;
}) {
  return (
    <article className="onboarding-card flex flex-col">
      <div className="flex items-start gap-4">
        <div className="onboarding-icon size-12">
          {icon}
        </div>
        <div>
          <h2 className="text-2xl font-bold">{title}</h2>
          <p className="mt-2 text-sm leading-6 onboarding-muted">{description}</p>
        </div>
      </div>
      <div className="mt-6 grid gap-3">
        {features.map((feature) => (
          <div className="flex items-center gap-2 text-sm font-semibold" key={feature}>
            <CheckCircle2 className="size-4 text-[var(--ui-forest)]" />
            {feature}
          </div>
        ))}
      </div>
      <Link
        className="btn-primary mt-6 w-full"
        href={href}
      >
        <HardHat className="size-4" />
        {buttonLabel}
        <ArrowRight className="size-4" />
      </Link>
    </article>
  );
}
