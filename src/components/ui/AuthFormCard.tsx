"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";

type AuthFormCardProps = {
  title: string;
  subtitle: string;
  action: string;
  submitLabel: string;
  switchLabel: string;
  switchHref: string;
  switchText: string;
  roleHref: string;
  children: ReactNode;
};

export function AuthFormCard({
  title,
  subtitle,
  action,
  submitLabel,
  switchLabel,
  switchHref,
  switchText,
  roleHref,
  children
}: AuthFormCardProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setToast(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    if (showPassword) formData.set("showPassword", "true");

    try {
      const formProps = Object.fromEntries(formData.entries());
      const response = await fetch(action, {
        method: "POST",
        body: JSON.stringify(formProps),
        headers: { "Content-Type": "application/json" }
      });

      if (response.redirected && response.ok) {
        window.location.assign(response.url);
        return;
      }

      if (response.ok) {
        setToast({ type: "success", message: "Success. Redirecting..." });
        window.location.href = switchHref;
        return;
      }

      const payload = await response.json().catch(() => null);
      setToast({ type: "error", message: payload?.error ?? "Something went wrong. Please try again." });
    } catch {
      setToast({ type: "error", message: "Could not reach RKISPro. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="onboarding-card max-w-xl">
      <Link className="onboarding-link text-sm" href={roleHref}>
        Back to role selection
      </Link>
      <div className="mt-5 flex items-start gap-3">
        <div className="onboarding-icon size-11">
          <ShieldCheck className="size-5" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="onboarding-muted mt-2 text-sm leading-6">{subtitle}</p>
        </div>
      </div>

      {toast ? (
        <div role={toast.type === "error" ? "alert" : "status"} className={`mt-5 ${toast.type === "success" ? "ui-feedback-success" : "ui-feedback-error"}`}>
          {toast.message}
        </div>
      ) : null}

      <form className="mt-6 grid gap-4" method="post" onSubmit={handleSubmit} aria-busy={loading}>
        {children}
        <PasswordVisibilityField showPassword={showPassword} setShowPassword={setShowPassword} />
        <button
          className="btn-primary"
          disabled={loading}
          type="submit"
        >
          {loading ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
          {submitLabel}
        </button>
      </form>

      <div className="onboarding-muted mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link className="onboarding-link" href="/auth/forgot-password">Forgot password?</Link>
        <p>
          {switchText} <Link className="onboarding-link" href={switchHref}>{switchLabel}</Link>
        </p>
      </div>
    </div>
  );
}

function PasswordVisibilityField({
  showPassword,
  setShowPassword
}: {
  showPassword: boolean;
  setShowPassword: (value: boolean) => void;
}) {
  return (
    <button
      className="onboarding-link inline-flex min-h-8 w-fit items-center gap-2 text-sm"
      onClick={() => {
        setShowPassword(!showPassword);
        document.querySelectorAll<HTMLInputElement>('input[type="password"], input[data-password-field="true"]').forEach((input) => {
          input.type = showPassword ? "password" : "text";
          input.dataset.passwordField = "true";
        });
      }}
      type="button"
    >
      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      {showPassword ? "Hide password" : "Show password"}
    </button>
  );
}
