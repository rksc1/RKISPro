"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { AuthField } from "@/components/ui/AuthField";

export function ForgotPasswordForm() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        body: new FormData(event.currentTarget),
        method: "POST"
      });
      const payload = await response.json().catch(() => null);
      if (response.ok) {
        setMessage(payload?.message ?? "Password reset email sent.");
      } else {
        setError(payload?.error ?? "Unable to send reset email.");
      }
    } catch {
      setError("Could not reach RKISPro. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="mt-6 grid gap-4 text-left" action="/api/auth/forgot-password" method="post" onSubmit={submit} aria-busy={loading}>
      <AuthField label="Email" name="email" type="email" required />
      {message ? <p role="status" className="ui-feedback-success">{message}</p> : null}
      {error ? <p role="alert" className="ui-feedback-error">{error}</p> : null}
      <button className="btn-primary" disabled={loading} type="submit">
        {loading ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
        Send reset email
      </button>
    </form>
  );
}
