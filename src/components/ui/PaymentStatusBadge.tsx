import type { PaymentStatus } from "@/types/auth";

const styles: Record<PaymentStatus, string> = {
  pending: "bg-amber-50 text-amber-700",
  paid: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-700",
  refunded: "bg-slate-50 text-slate-700"
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span className={`status-chip ${styles[status]}`}>
      {status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ")}
    </span>
  );
}
