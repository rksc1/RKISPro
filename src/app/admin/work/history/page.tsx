import { notFound } from "next/navigation";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/require-role";
import { getQueueOwnerHistory } from "@/services/admin-assignment-service";
import { isManagedQueue } from "@/services/admin-work-service";

export default async function WorkHistoryPage({ searchParams }: { searchParams: Promise<{ queue?: string; item?: string }> }) {
  await requireRole("admin");
  const { queue, item } = await searchParams;
  if ((queue !== "rfq" && !isManagedQueue(queue)) || !item || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item)) notFound();
  const entries = await getQueueOwnerHistory(queue, item);
  return (
    <AdminLayout title="Ownership history">
      <div><Button variant="secondary" href={queue === "rfq" ? "/admin/requests" : `/admin/work?queue=${queue}`}>Back to queue</Button></div>
      <Card className="grid gap-3">
        <h2 className="font-bold">Recent changes</h2>
        {entries.length === 0 ? <p className="text-sm text-muted">No ownership changes have been recorded for this item.</p> : (
          <ul className="divide-y divide-line">
            {entries.map((entry) => (
              <li key={entry.id} className="grid gap-1 py-3 text-sm">
                <span className="font-semibold">{entry.from} → {entry.to}</span>
                <span className="text-muted">{entry.actor} · <time dateTime={entry.when}>{new Date(entry.when).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</time></span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminLayout>
  );
}
