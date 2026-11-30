import type { QuickBookingStatus } from "@/types/auth";

const styles: Record<QuickBookingStatus, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  assigned: "bg-teal-50 text-teal-700 ring-teal-200",
  accepted: "bg-teal-50 text-teal-700 ring-teal-200",
  in_progress: "bg-amber-50 text-amber-700 ring-amber-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200"
};

export function QuickBookingStatusBadge({ status }: { status: QuickBookingStatus }) {
  return <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${styles[status]}`}>{status.replaceAll("_", " ")}</span>;
}
