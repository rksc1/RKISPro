import { VendorPayoutForm } from "@/components/ui/VendorPayoutForm";
import { getSupabase } from "@/lib/db";
import { redirect } from "next/navigation";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FinancialSummaryCard } from "@/components/ui/FinancialSummaryCard";
import { PaymentCard } from "@/components/ui/PaymentCard";
import { getAdminFromCookie } from "@/lib/auth";
import { getProjectFinanceForRole } from "@/services/finance-service";
import type { PaymentDirection, PaymentStatus, PaymentType } from "@/types/auth";

const paymentTypes: PaymentType[] = ["advance", "milestone", "final"];
const paymentDirections: PaymentDirection[] = ["customer_to_platform", "customer_to_vendor"];
const paymentStatuses: PaymentStatus[] = ["pending", "paid", "failed", "refunded"];

export default async function AdminProjectFinancePage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromCookie();
  if (!admin) redirect("/auth?mode=login");

  const { id } = await params;
  const finance = await getProjectFinanceForRole({ projectId: id, role: "admin", userId: admin.id });
  if (!finance) redirect("/admin/projects");

  const costs = await getSupabase().rpc("project_direct_cost", { pid: id });
  if (costs.error) throw new Error("Unable to load project costs");
  const directCost = Number(costs.data);

  return (
    <AdminLayout title="Project Finance">
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-gold">Financial ledger</p>
            <h2 className="mt-1 text-2xl font-black text-slate-950">{finance.project.request?.projectTitle ?? "Project"}</h2>
            <p className="text-sm text-muted">
              {finance.project.customer?.companyName} / {finance.project.vendor?.companyName}
            </p>
          </div>
          <Button href={`/admin/projects/${id}`} variant="secondary">Back to project</Button>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <FinancialSummaryCard label="Project value" amount={finance.financial.projectValue} />
        <FinancialSummaryCard label="Advance received" amount={finance.financial.advanceReceived} />
        <FinancialSummaryCard label="Total received" amount={finance.financial.totalReceived} />
        <FinancialSummaryCard label="Vendor paid" amount={finance.financial.vendorPaid} />
        <FinancialSummaryCard label="Pending customer balance" amount={finance.financial.pendingCustomerBalance} />
        <FinancialSummaryCard label="Pending vendor payout" amount={finance.financial.pendingVendorPayout} />
        <FinancialSummaryCard label="Contracted gross spread" amount={finance.financial.commissionAmount} detail={`${finance.financial.commissionPercentage}%`} />
        <FinancialSummaryCard label="Collected gross spread" amount={finance.financial.profitAmount} />
        <FinancialSummaryCard label="Recorded direct costs" amount={directCost} />
        <FinancialSummaryCard label="Collected contribution after recorded costs" amount={finance.financial.profitAmount - directCost} />
      </div>
      <Card>
        <form action={`/api/admin/projects/${id}/costs`} method="post" className="grid gap-3 md:grid-cols-4">
          <label>Direct cost<select name="category" className="block">{["qa", "freight", "payment_fee", "scrap", "other"].map(kind => <option key={kind}>{kind}</option>)}</select></label>
          <label>Invoice or voucher reference<input name="reference" required className="block border" /></label>
          <label>Amount (INR)<input name="amount" type="number" min="0.01" step="0.01" required className="block border" /></label>
          <Button type="submit">Record cost</Button>
        </form>
      </Card>

      <VendorPayoutForm projectId={id} vendorId={finance.project.vendorId} pendingPayout={finance.financial.pendingVendorPayout} />

      <Card>
        <h3 className="text-lg font-black text-slate-950">Add payment record</h3>
        <form action={`/api/admin/projects/${id}/payments`} className="mt-4 grid gap-4 md:grid-cols-3" method="post">
          <label className="grid gap-2 text-sm font-semibold">
            Type
            <select className="min-h-11 rounded-md border border-line bg-white px-3" name="paymentType">
              {paymentTypes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Direction
            <select className="min-h-11 rounded-md border border-line bg-white px-3" name="paymentDirection">
              {paymentDirections.map((direction) => <option key={direction} value={direction}>{direction.replaceAll("_", " ")}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Status
            <select className="min-h-11 rounded-md border border-line bg-white px-3" name="status">
              {paymentStatuses.filter(status => status !== "refunded").map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Amount
            <input className="min-h-11 rounded-md border border-line px-3" min="1" name="amount" required type="number" />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Method
            <input className="min-h-11 rounded-md border border-line px-3" name="paymentMethod" placeholder="cash, upi, bank_transfer" />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Reference
            <input className="min-h-11 rounded-md border border-line px-3" name="referenceNumber" required placeholder="Bank or voucher reference" />
          </label>
          <label className="grid gap-2 text-sm font-semibold md:col-span-3">
            Notes
            <textarea className="min-h-24 rounded-md border border-line px-3 py-2" name="notes" />
          </label>
          <div className="md:col-span-3">
            <Button type="submit">Save payment</Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-4">
        {finance.payments.length === 0 ? (
          <Card><p className="text-sm text-muted">No payment records yet.</p></Card>
        ) : finance.payments.map((payment) => {
          const isReconciliationOnly = payment.paymentMethod === "razorpay" || payment.paymentDirection === "platform_to_vendor";
          return (
          <PaymentCard
            key={payment.id}
            payment={payment}
            actions={isReconciliationOnly ? (
              <form action={`/api/admin/projects/${id}/payments/${payment.id}`} className="grid gap-3 border-t border-line pt-4 md:grid-cols-[1fr_auto]" method="post">
                <input name="status" type="hidden" value="paid" />
                <label className="grid gap-2 text-sm font-semibold">
                  Manual reconciliation note
                  <input
                    className="min-h-10 rounded-md border border-line px-3 text-sm"
                    name="notes"
                    placeholder="Bank or gateway reconciliation note"
                    defaultValue={payment.notes ?? ""}
                  />
                </label>
                <div className="flex items-end">
                  <Button type="submit">Save note</Button>
                </div>
              </form>
            ) : (
              <form action={`/api/admin/projects/${id}/payments/${payment.id}`} className="grid gap-3 border-t border-line pt-4 md:grid-cols-5" method="post">
                <select className="min-h-10 rounded-md border border-line bg-white px-3 text-sm" name="status" defaultValue={payment.status}>
                  {paymentStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
                <input className="min-h-10 rounded-md border border-line px-3 text-sm" name="paymentMethod" placeholder="Method" defaultValue={payment.paymentMethod ?? ""} />
                <input className="min-h-10 rounded-md border border-line px-3 text-sm" name="referenceNumber" placeholder="Reference" defaultValue={payment.referenceNumber ?? ""} />
                <input className="min-h-10 rounded-md border border-line px-3 text-sm" name="notes" placeholder="Notes" defaultValue={payment.notes ?? ""} />
                <Button type="submit">Update</Button>
              </form>
            )}
          />
        )})}
      </div>
    </AdminLayout>
  );
}
