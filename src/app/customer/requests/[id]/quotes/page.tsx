import { notFound } from "next/navigation";
import { CustomerLayout } from "@/components/layout/CustomerLayout";
import { SubmissionForm } from "@/components/ui/SubmissionForm";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuoteCard } from "@/components/ui/QuoteCard";
import { getCustomerFromCookie } from "@/lib/auth";
import { getApprovedQuotesForCustomerRequest } from "@/services/vendor-quote-service";

export const dynamic = "force-dynamic";

export default async function CustomerQuoteComparisonPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, customer] = await Promise.all([params, getCustomerFromCookie()]);

  if (!customer) notFound();

  const { request, quotes } = await getApprovedQuotesForCustomerRequest(id, customer.id);

  if (!request) notFound();

  return (
    <CustomerLayout title="Compare structured quotations">
      <Card>
        <div className="grid gap-3">
          <h2 className="text-2xl font-black text-slate-950">{request.project_title}</h2>
          <p className="text-sm text-muted">{request.description}</p>
          <div className="grid gap-2 text-sm md:grid-cols-4">
            <span><strong>Service:</strong> {request.service_type}</span>
            <span><strong>Material:</strong> {request.material_type}</span>
            <span><strong>Location:</strong> {request.location}</span>
            <span><strong>Deadline:</strong> {request.deadline}</span>
          </div>
          <p className="text-sm text-muted">
            Review amount alongside delivery timeline, vendor capability, verification status, admin notes, and execution risk before awarding.
          </p>
          <p className="text-sm font-semibold text-slate-800">{quotes.length} approved quotations</p>
        </div>
      </Card>

      {quotes.length === 0 ? (
        <EmptyState
          title="Quotes are under review"
          description="RKISPro is reviewing vendor submissions. Approved structured quotations will appear here with capability, timeline, verification, and execution-risk context."
        />
      ) : (
        <div className="grid gap-4">
          {quotes.map((quote) => (
            <QuoteCard
              key={quote.id}
              quote={quote}
              footer={
                request.status === "quotes_ready" ? (
                  <ConfirmDialog
                    title="Award to this vendor?"
                    description={`Award to ${quote.vendor?.companyName ?? "this workshop"} for INR ${Number(quote.amount).toLocaleString("en-IN")} with the quoted timeline of ${quote.timeline}. Confirm that you have reviewed the scope and exclusions.`}
                    actionLabel="Award Vendor"
                  >
                    <SubmissionForm label="Confirm award" successPath="/customer/projects" action={`/api/customer/requests/${request.id}/select-vendor`}>
                      <input type="hidden" name="buyerAmount" value={quote.amount} />
                      <input type="hidden" name="quoteId" value={quote.id} />
                      
                    </SubmissionForm>
                  </ConfirmDialog>
                ) : (
                  <div className="rounded-md border border-line bg-canvas p-3 text-sm font-semibold text-muted text-center">
                    {request.status === "awarded" ? "This enquiry has been awarded. Follow progress in Projects." : "RKISPro is finalising quotations. You will be notified when they are ready."}
                  </div>
                )
              }
            />
          ))}
        </div>
      )}
    </CustomerLayout>
  );
}
