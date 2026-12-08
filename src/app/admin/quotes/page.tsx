import { requireRole } from "@/lib/auth/require-role";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { QuoteCard } from "@/components/ui/QuoteCard";
import { getAdminVendorQuotes } from "@/services/vendor-quote-service";
import type { VendorQuoteStatus } from "@/types/auth";

export const dynamic = "force-dynamic";

function isQuoteStatus(value?: string): value is VendorQuoteStatus {
  return value === "pending" || value === "approved" || value === "rejected" || value === "selected" || value === "not_selected";
}

export default async function AdminQuotesPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireRole("admin");
  const filters = await searchParams;
  const status = isQuoteStatus(filters.status) ? filters.status : "";
  const quotes = await getAdminVendorQuotes(status);

  return (
    <AdminLayout title="Quote review">
      <Card>
        <form className="grid gap-4 md:grid-cols-[1fr_auto]" action="/admin/quotes">
          <label className="grid gap-1.5 text-sm font-semibold text-ink" htmlFor="status">
            Status
            <select
              className="min-h-11 rounded-md border border-line bg-white px-3 text-sm font-normal outline-none focus:border-brand"
              defaultValue={status}
              id="status"
              name="status"
            >
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="selected">Selected</option>
              <option value="not_selected">Not selected</option>
            </select>
          </label>
          <div className="flex items-end">
            <Button type="submit">Filter</Button>
          </div>
        </form>
      </Card>
      <div className="grid gap-4">
        {quotes.map((quote) => (
          <div key={quote.id} id={`quote-${quote.id}`} className="scroll-mt-4">
          <QuoteCard
            quote={quote}
            footer={
              <div className="grid gap-3 border-t border-line pt-4">
                <div className="grid gap-1 text-sm text-muted md:grid-cols-3">
                  <span>Created: {new Date(quote.createdAt).toLocaleDateString()}</span>
                  <span>Customer location: {quote.request?.location ?? "N/A"}</span>
                  <span>Vendor: {quote.vendor?.companyName ?? "N/A"}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <form className="grid w-full gap-3 rounded border border-line p-4" action={`/api/admin/quotes/${quote.id}/status`} method="post">
                    <Input label="Buyer gross spread (%)" name="spread" type="number" min={10} max={12} step="0.01" defaultValue={10} required />
                    <input type="hidden" name="status" value="approved" />
                    <label className="flex items-start gap-3 text-sm text-slate-700">
                      <input type="checkbox" name="quotesReady" value="true" className="mt-1 size-4" />
                      Make approved quotations available for buyer comparison after this approval.
                    </label>
                    <Button type="submit">Approve quotation</Button>
                  </form>
                  <form className="flex flex-wrap gap-2" action={`/api/admin/quotes/${quote.id}/status`} method="post">
                    <input type="hidden" name="status" value="rejected" />
                    <Input label="Admin notes" name="adminNotes" placeholder="Optional reason" />
                    <div className="flex items-end">
                      <Button type="submit" variant="danger">Reject</Button>
                    </div>
                  </form>
                </div>
              </div>
            }
          />
          </div>
        ))}
        {quotes.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">No quotes match the selected filter.</p>
          </Card>
        ) : null}
      </div>
    </AdminLayout>
  );
}
