import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { ArrowLeft } from "lucide-react";

const policyLinks = [
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/vendor-agreement", label: "Vendor Agreement" },
  { href: "/cookies", label: "Cookie Policy" },
];

export function AuthBackground({ children }: { children: ReactNode }) {
  return (
    <main className="onboarding min-h-screen">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <Logo variant="dark" size="sm" />
          <Link
            href="/"
            className="onboarding-link inline-flex min-h-11 items-center gap-1.5 px-2 text-sm"
          >
            <ArrowLeft className="size-4" />
            Back to home
          </Link>
        </header>

        <section className="flex min-w-0 flex-1 flex-col items-center justify-center py-7 sm:py-10">
          {children}
        </section>

        <footer className="onboarding-muted flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-[var(--ui-paper-line)] pt-5 text-center text-xs">
          <span>By continuing, you agree to RKISPro Terms and Policies.</span>
          {policyLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="onboarding-link inline-flex min-h-8 items-center"
            >
              {link.label}
            </Link>
          ))}
        </footer>
      </div>
    </main>
  );
}
