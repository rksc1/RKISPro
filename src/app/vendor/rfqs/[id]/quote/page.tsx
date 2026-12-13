import { notFound } from "next/navigation";
import { VendorLayout } from "@/components/layout/VendorLayout";
import Link from "next/link";
import { SubmissionForm } from "@/components/ui/SubmissionForm";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { getVendorFromCookie } from "@/lib/auth";
import { getVendorNotificationById } from "@/services/vendor-notification-service";
import { isApprovedVendor } from "@/services/vendor-service";

export const dynamic = "force-dynamic";

export default async function VendorQuotePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, vendor] = await Promise.all([params, getVendorFromCookie()]);
  if (vendor && !(await isApprovedVendor(vendor.id))) notFound();
  const notification = vendor ? await getVendorNotificationById(id, vendor.id) : null;

  if (!notification) notFound();

  return (
    <VendorLayout title="Submit quotation">
      <Card className="max-w-2xl">
        <Link href="/vendor/rfqs" className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--ui-forest)] underline underline-offset-2">Back to assigned enquiries</Link>
        <p className="mb-5 text-sm text-slate-600">Include the full workshop price and state what it covers. RKISPro reviews your quotation before sharing a buyer offer.</p>
        <SubmissionForm label="Submit quotation for review" successPath="/vendor/rfqs" action={`/api/vendor/rfqs/${notification.id}/quote`}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <Input label="Workshop quotation (INR)" name="amount" type="number" inputMode="decimal" min={0.01} step="0.01" required />
            <Input label="Timeline" name="timeline" placeholder="Example: 15 working days" required />
          </div>
          <Textarea label="Scope, inclusions and exclusions" name="notes" rows={5} required />
          <Input
            label="Supporting quotation (optional)"
            name="attachment"
            type="file"
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
          />
          <p className="text-xs text-slate-600">Maximum attachment size 20 MiB. After submission, track the review from Assigned RFQs.</p>
        </SubmissionForm>
      </Card>
    </VendorLayout>
  );
}
