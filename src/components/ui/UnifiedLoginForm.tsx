"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, LogIn, ShieldCheck } from "lucide-react";
import { AuthField } from "@/components/ui/AuthField";
import { enquiryLink } from "@/lib/auth/enquiry-return";

function friendlyLoginError(message?: string) {
  const normalizedMessage = String(message ?? "").toLowerCase();

  if (normalizedMessage.includes("invalid credentials")) {
    return "Email or password is incorrect. Please check the details and try again.";
  }
  if (normalizedMessage.includes("confirm your email")) {
    return "Please confirm your email before logging in.";
  }
  if (normalizedMessage.includes("vendor") && normalizedMessage.includes("pending")) {
    return "Your vendor account is still under RKISPro approval. You can log in after verification is complete.";
  }
  if (normalizedMessage.includes("profile") || normalizedMessage.includes("role account")) {
    return "Your account profile is incomplete. Please contact RKISPro support to finish setup.";
  }
  if (normalizedMessage.includes("not active") || normalizedMessage.includes("blocked") || normalizedMessage.includes("rejected")) {
    return "This account is not active. Please contact RKISPro support.";
  }

  return message ?? "Login failed. Please check your details and try again.";
}

export function UnifiedLoginForm({
  initialMessage,
  initialEmail = "",
  enquiryNext = null
}: {
  initialMessage?: string;
  initialEmail?: string;
  enquiryNext?: string | null;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState(initialEmail);
  const [needsConfirmation, setNeedsConfirmation] = useState(initialMessage === "confirm-email");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(
    initialMessage === "confirm-email"
      ? { type: "error", message: "Please confirm your email before logging in." }
      : null
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setToast(null);

    try {
      const response = await fetch("/api/auth/login", {
        body: JSON.stringify({ email, password: event.currentTarget.password.value }),
        headers: { "Content-Type": "application/json" },
        method: "POST"
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        setToast({ type: "error", message: friendlyLoginError(payload?.error) });
        setNeedsConfirmation(Boolean(payload?.needsConfirmation));
        return;
      }

      setToast({ type: "success", message: "Login successful. Redirecting..." });
      const next = new URLSearchParams(window.location.search).get("next");
      const target = next && URL.canParse(next, window.location.origin) ? new URL(next, window.location.origin) : null;
      const roleRoot = String(payload?.redirectTo ?? "").split("/")[1];
      window.location.href = target && target.origin === window.location.origin && target.pathname.startsWith("/" + roleRoot + "/")
        ? target.pathname + target.search : payload?.redirectTo ?? "/";
    } catch {
      setToast({ type: "error", message: "Could not reach RKISPro. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  async function resendConfirmation() {
    if (loading || !email) return;
    setLoading(true);
    setToast(null);
    try {
      const response = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next: enquiryNext })
      });
      const payload = await response.json().catch(() => null);
      setToast(response.ok
        ? { type: "success", message: payload?.message ?? "Confirmation email sent again." }
        : { type: "error", message: payload?.error ?? "Could not resend confirmation email." });
    } catch {
      setToast({ type: "error", message: "Could not resend confirmation email. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="onboarding-card max-w-lg">
      <div className="grid justify-items-center text-center">
        <div className="onboarding-icon size-10">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Login to RKISPro</h1>
      </div>

      {toast ? (
        <div role={toast.type === "error" ? "alert" : "status"} className={`mt-5 ${toast.type === "success" ? "ui-feedback-success" : "ui-feedback-error"}`}>
          {toast.message}
        </div>
      ) : null}

      <form className="mt-6 grid gap-4" method="post" onSubmit={handleSubmit} aria-busy={loading}>
        <AuthField
          autoComplete="email"
          label="Email"
          name="email"
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          value={email}
          required
        />
        <AuthField
          autoComplete="current-password"
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          required
        />
        <button
          className="onboarding-link inline-flex min-h-8 w-fit items-center gap-2 text-sm"
          onClick={() => setShowPassword((value) => !value)}
          type="button"
        >
          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          {showPassword ? "Hide password" : "Show password"}
        </button>
        <button
          className="btn-primary"
          disabled={loading}
          type="submit"
        >
          {loading ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : <LogIn className="size-4" aria-hidden="true" />}
          Login
        </button>
      </form>

      {needsConfirmation ? (
        <div className="mt-4 grid gap-3 rounded-lg border border-[var(--ui-paper-line)] bg-[var(--ui-paper)] p-4">
          <p className="onboarding-muted text-sm leading-6">
            Did not receive the confirmation email? Enter the same email and resend it.
          </p>
          <button
            className="btn-secondary"
            disabled={loading || !email}
            type="button"
            onClick={resendConfirmation}
          >
            Resend confirmation email
          </button>
        </div>
      ) : null}

      <div className="onboarding-muted mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link className="onboarding-link" href="/auth/forgot-password">Forgot password?</Link>
        <p>
          New to RKISPro? <Link className="onboarding-link" href={enquiryNext ? enquiryLink("/customer/register", enquiryNext) : "/auth"}>Create account</Link>
        </p>
      </div>
      <div className="onboarding-muted mt-4 border-t border-[var(--ui-paper-line)] pt-3 text-sm leading-6">
        Need help accessing your account?{" "}
        <Link className="onboarding-link" href="/contact">
          Contact RKISPro support
        </Link>
        .
      </div>
      <p className="onboarding-muted mt-5 text-center text-xs leading-5">
        By continuing, you agree to RKISPro Terms, Privacy Policy, Vendor Agreement, and Marketplace Policies.
      </p>
    </div>
  );
}
