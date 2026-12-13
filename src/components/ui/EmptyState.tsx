import { Card } from "@/components/ui/Card";
import type { ReactNode } from "react";

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card>
      <div className="grid place-items-start gap-2 py-4 sm:py-6">
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="max-w-prose text-sm leading-6 text-[var(--ui-paper-muted)]">{description}</p>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </Card>
  );
}
