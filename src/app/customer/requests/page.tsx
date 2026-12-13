import Link from "next/link";
import { CustomerLayout } from "@/components/layout/CustomerLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getCustomerFromCookie } from "@/lib/auth";
import { getCustomerMarketplaceRequests } from "@/services/marketplace-request-service";
import { ArrowRight, Clock, FileText, Layers, MapPin, Plus, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CustomerRequestsPage() {
  const customer = await getCustomerFromCookie();
  if (!customer) return null;

  const requests = await getCustomerMarketplaceRequests(customer.id);

  return (
    <CustomerLayout title="My Industrial Requests">
      <div className="grid gap-6">
        {/* Header Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mt-1 text-sm text-[var(--ui-paper-muted)]">
              Track the engineering review, contractor shortlisting, and quotation status for all your posted industrial jobs.
            </p>
          </div>
          <Button href="/customer/request/new" className="gap-2">
            <Plus className="size-4" />
            <span>Post New Requirement</span>
          </Button>
        </div>

        {/* Requests List */}
        {requests.length === 0 ? (
          <EmptyState
            title="No requests yet"
            description="Once you post a requirement, you can track its review and quotations here."
          />
        ) : (
          <div className="grid gap-4">
            {requests.map((request) => {
              const hasQuotesReady = request.status === "quotes_ready";

              return (
                <Card
                  key={request.id}
                  className={`transition hover:border-teal-500/50 hover:shadow-md ${
                    hasQuotesReady ? "border-teal-500/40 bg-teal-50/10 ring-1 ring-teal-500/20" : ""
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="grid min-w-0 gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href={`/customer/requests/${request.id}`}
                          className="text-lg font-bold text-slate-900 hover:text-[var(--ui-forest)] transition"
                        >
                          {request.projectTitle}
                        </Link>
                        <StatusBadge status={request.status} />
                      </div>

                      <p className="line-clamp-2 text-sm text-slate-600 leading-relaxed">
                        {request.description}
                      </p>

                      <div className="mt-1 flex flex-wrap gap-4 text-xs font-medium text-[var(--ui-paper-muted)]">
                        <span className="flex items-center gap-1.5">
                          <Layers className="size-3.5 text-[var(--ui-forest)]" />
                          <strong>Service:</strong> {request.serviceType}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <ShieldCheck className="size-3.5 text-[var(--ui-forest)]" />
                          <strong>Material:</strong> {request.materialType}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-[var(--ui-forest)]" />
                          {request.location}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock className="size-3.5 text-[var(--ui-forest)]" />
                          <strong>Deadline:</strong> {request.deadline}
                        </span>
                        {request.drawingUrls?.length > 0 && (
                          <span className="flex items-center gap-1.5">
                            <FileText className="size-3.5 text-[var(--ui-forest)]" />
                            {request.drawingUrls.length} File(s)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-row sm:flex-col gap-2">
                      {hasQuotesReady ? (
                        <Button href={`/customer/requests/${request.id}/quotes`} className="gap-2 whitespace-nowrap">
                          <span>Compare Quotes</span>
                          <ArrowRight className="size-4" />
                        </Button>
                      ) : (
                        <Button
                          href={`/customer/requests/${request.id}`}
                          variant="secondary"
                          className="gap-2 whitespace-nowrap"
                        >
                          <span>View Details</span>
                          <ArrowRight className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
