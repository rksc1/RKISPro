import type { QuickBookingStatus } from "@/types/auth";

const styles: Record<QuickBookingStatus, string> = {
  pending: "bg-amber-50 text-amber-700",
  assigned: "bg-[var(--ui-forest-soft)] text-[var(--ui-forest)]",
  accepted: "bg-[var(--ui-forest-soft)] text-[var(--ui-forest)]",
  in_progress: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700"
};

export function QuickBookingStatusBadge({ status }: { status: QuickBookingStatus }) {
  return <span className={`status-chip ${styles[status]}`}>{status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ")}</span>;
}
