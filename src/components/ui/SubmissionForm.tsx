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
    <form className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4" action={action} method="post" encType="multipart/form-data" onSubmit={submit} aria-busy={busy}>
      {error && <p role="alert" className="ui-feedback-error">{error}</p>}
      {children}
      <button disabled={busy} className="btn-primary" type="submit">
        {busy ? "Submitting..." : label}
      </button>
    </form>
  );
}
