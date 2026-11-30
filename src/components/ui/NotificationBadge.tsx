import type { NotificationType } from "@/types/auth";

const styles: Record<NotificationType, string> = {
  info: "bg-slate-50 text-slate-700 ring-slate-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  error: "bg-red-50 text-red-700 ring-red-200"
};

export function NotificationBadge({ type }: { type: NotificationType }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${styles[type]}`}>
      {type}
    </span>
  );
}
