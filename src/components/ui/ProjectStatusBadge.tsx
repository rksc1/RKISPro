import type { ProjectStatus } from "@/types/auth";

const classes: Record<ProjectStatus, string> = {
  awarded: "bg-[var(--ui-forest-soft)] text-[var(--ui-forest)]",
  in_progress: "bg-amber-100 text-amber-800",
  on_hold: "bg-slate-200 text-slate-700",
  completed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-800"
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span className={`status-chip ${classes[status]}`}>
      {status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ")}
    </span>
  );
}
