import type { MilestoneStatus } from "@/types/auth";

const classes: Record<MilestoneStatus, string> = {
  pending: "bg-slate-200 text-slate-700",
  in_progress: "bg-amber-100 text-amber-800",
  in_review: "bg-[var(--ui-forest-soft)] text-[var(--ui-forest)]",
  completed: "bg-emerald-100 text-emerald-800",
  delayed: "bg-red-100 text-red-800",
  cancelled: "bg-slate-300 text-slate-800"
};

export function MilestoneStatusBadge({ status }: { status: MilestoneStatus }) {
  return <span className={`status-chip ${classes[status]}`}>{status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ")}</span>;
}
