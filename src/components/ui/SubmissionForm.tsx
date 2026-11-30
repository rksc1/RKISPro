"use client";

import { useState, type FormEvent, type ReactNode } from "react";

export function SubmissionForm({ action, children, label, successPath }: {
  action: string;
  children: ReactNode;
  label: string;
  successPath: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(action, { method: "POST", body: new FormData(event.currentTarget) });
      if (response.redirected) {
        window.location.assign(response.url);
        return;
      }
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error ?? "Unable to submit. Review the details and retry.");
        return;
      }
      window.location.assign(successPath);
    } catch {
      setError("Connection interrupted. Your entries are still here. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="grid gap-4" action={action} method="post" encType="multipart/form-data" onSubmit={submit} aria-busy={busy}>
      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {children}
      <button disabled={busy} className="min-h-11 rounded bg-brand px-5 py-3 font-semibold text-white disabled:opacity-60" type="submit">
        {busy ? "Submitting..." : label}
      </button>
    </form>
  );
}
