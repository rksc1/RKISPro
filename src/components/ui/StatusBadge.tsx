import type { MarketplaceRequestStatus, VendorStatus } from "@/types/auth";

type Status = VendorStatus | MarketplaceRequestStatus;

const classes: Record<Status, string> = {
  Pending: "bg-amber-100 text-amber-800",
  Approved: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-red-100 text-red-800",
  Inactive: "bg-slate-200 text-slate-700",
  Distributed: "bg-[var(--ui-forest-soft)] text-[var(--ui-forest)]",
  quotes_ready: "bg-amber-100 text-amber-800",
  awarded: "bg-[var(--ui-forest-soft)] text-[var(--ui-forest)]"
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status-chip ${classes[status]}`}>{status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ")}</span>;
}
