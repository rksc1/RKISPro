import type { VendorQuoteStatus } from "@/types/auth";

const classes: Record<VendorQuoteStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  selected: "bg-teal-100 text-teal-800",
  not_selected: "bg-slate-200 text-slate-700"
};

export function QuoteStatusBadge({ status }: { status: VendorQuoteStatus }) {
  const labels: Record<VendorQuoteStatus, string> = {
    pending: "Admin review",
    approved: "Approved for comparison",
    rejected: "Not approved",
    selected: "Awarded",
    not_selected: "Not selected"
  };

  return (
    <span className={`inline-flex w-max items-center rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${classes[status]}`}>
      {labels[status]}
    </span>
  );
}
