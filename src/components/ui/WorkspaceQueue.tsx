import Link from "next/link";
import type { ReactNode } from "react";

const tones = {
  neutral: "bg-slate-100 text-slate-800",
  attention: "bg-amber-100 text-amber-900",
  blocked: "bg-red-100 text-red-900",
  complete: "bg-emerald-100 text-emerald-900",
} as const;

type Tone = keyof typeof tones;

export function WorkspaceStatus({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`status-chip ${tones[tone]}`}>{children}</span>;
}

export function WorkspaceNotice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <p role={error ? "alert" : "status"} className={error ? "ui-feedback-error" : "ui-feedback-success"}>{children}</p>;
}

export function workspaceOwner(ownerId: string | null | undefined, actor: string, roster: { id: string; name: string }[]) {
  if (!ownerId) return "Unassigned";
  if (ownerId === actor) return "Assigned to you";
  return roster.find(member => member.id === ownerId)?.name ?? "Assigned";
}

export function WorkSummary({ owner, status, nextAction }: { owner: string; status: ReactNode; nextAction: ReactNode }) {
  return (
    <dl className="workspace-summary">
      <div><dt>Owner</dt><dd>{owner}</dd></div>
      <div><dt>Status</dt><dd>{status}</dd></div>
      <div><dt>Next action</dt><dd>{nextAction}</dd></div>
    </dl>
  );
}

export function WorkQueueRow({ href, title, context, owner, status, nextAction }: {
  href: string;
  title: string;
  context?: ReactNode;
  owner: string;
  status: ReactNode;
  nextAction: ReactNode;
}) {
  return (
    <Link href={href} className="workspace-row">
      <div className="min-w-0">
        <h3 className="font-semibold">{title}</h3>
        {context && <p className="mt-1 text-sm text-[var(--ui-paper-muted)]">{context}</p>}
      </div>
      <WorkSummary owner={owner} status={status} nextAction={nextAction} />
    </Link>
  );
}
