"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { AuthField } from "@/components/ui/AuthField";
import { enquiryLink } from "@/lib/auth/enquiry-return";

export function EmailConfirmationNotice({
  email = "",
  role,
  compact = false,
  enquiryNext = null
}: {
  email?: string;
  role?: string;
  compact?: boolean;
  enquiryNext?: string | null;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: new FormData(event.currentTarget).get("email"), next: enquiryNext })
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        setError(payload?.error ?? "Could not resend confirmation email.");
        return;
      }

      setMessage(payload?.message ?? "Confirmation email sent again.");
    } catch {
      setError("Could not resend confirmation email. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`onboarding-card text-center ${compact ? "mt-5" : "max-w-xl"}`}>
      <div className="onboarding-icon mx-auto size-12">
        <MailCheck className="size-8" />
      </div>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Check your email to confirm your account</h1>
      <p className="mt-3 text-sm leading-6 onboarding-muted">
        We&apos;ve sent a confirmation link to your email address. Please verify your email before logging in to RKISPro.
      </p>
      {role === "vendor" ? (
        <p className="mt-3 rounded-lg border border-[var(--ui-paper-line)] bg-[var(--ui-paper)] px-4 py-3 text-sm">
          Your vendor profile will be reviewed after email verification.
        </p>
      ) : null}

      <form className="mt-6 grid gap-3 text-left" method="post" onSubmit={resend} aria-busy={loading}>
        <AuthField defaultValue={email} label="Email" name="email" type="email" required />
        <button
          className="btn-secondary"
          disabled={loading}
          type="submit"
        >
          {loading ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
          Resend confirmation email
        </button>
      </form>

      {message ? <p role="status" className="ui-feedback-success mt-4">{message}</p> : null}
      {error ? <p role="alert" className="ui-feedback-error mt-4">{error}</p> : null}

      <Link className="btn-primary mt-6" href={enquiryLink("/auth?mode=login", enquiryNext)}>
        Go to Login
      </Link>
    </div>
  );
}
