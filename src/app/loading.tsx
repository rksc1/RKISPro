import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="onboarding flex min-h-screen flex-col items-center justify-center gap-4 px-4" role="status" aria-live="polite">
      <Loader2 className="h-8 w-8 motion-safe:animate-spin" aria-hidden="true" />
      <p className="onboarding-muted text-sm font-medium">Loading RKISPro workspace…</p>
    </div>
  );
}
