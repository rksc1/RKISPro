import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 bg-canvas px-4" role="status" aria-live="polite">
      <Loader2 className="h-8 w-8 animate-spin text-teal-700" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-600">Loading RKISPro workspace…</p>
    </div>
  );
}
