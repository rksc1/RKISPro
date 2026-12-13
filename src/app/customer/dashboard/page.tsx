import Link from "next/link";
import { CustomerLayout } from "@/components/layout/CustomerLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatStatus, normalizeStatus } from "@/lib/status";
import { getCustomerFromCookie } from "@/lib/auth";
import { getCustomerById } from "@/services/customer-service";
import { getCustomerMarketplaceRequests } from "@/services/marketplace-request-service";
import { getCustomerProjects } from "@/services/project-service";
import {
  FileText,
  Calculator,
  Building2,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Receipt,
  Wrench,
  ChevronRight,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CustomerDashboardPage() {
  const session = await getCustomerFromCookie();
  const [customer, requests, projects] = session
    ? await Promise.all([
        getCustomerById(session.id),
        getCustomerMarketplaceRequests(session.id),
        getCustomerProjects(session.id),
      ])
    : [null, [], []];

  const countByStatus = (statuses: string[]) =>
    requests.filter((request) => statuses.includes(normalizeStatus(request.status))).length;

  const activeProjects = projects.filter(
    (p) => p.status === "in_progress" || p.status === "awarded"
  );
  const completedProjects = projects.filter((p) => p.status === "completed");
  const quotesReadyRequests = requests.filter(
    (r) => r.status === "quotes_ready"
  );

  const totalCommittedValue = projects.reduce(
    (sum, p) => sum + Number(p.projectValue || 0),
    0
  );

  const summaryCards = [
    {
      label: "RFQs Under Review",
      value: countByStatus(["pending"]),
      note: "Engineering review by RKISPro QA",
      href: "/customer/requests",
    },
    {
      label: "Quotes Ready to Compare",
      value: quotesReadyRequests.length,
      note: "Standardized contractor bids",
      href: "/customer/requests",
      highlight: quotesReadyRequests.length > 0,
    },
    {
      label: "Active Production Projects",
      value: activeProjects.length,
      note: "In fabrication / shop-floor QC",
      href: "/customer/projects",
    },
    {
      label: "Completed Work Orders",
      value: completedProjects.length,
      note: "Delivered with MTC & gate pass",
      href: "/customer/projects",
    },
    {
      label: "Total Production Value",
      value: `₹${(totalCommittedValue / 100000).toFixed(1)}L`,
      note: "Committed across all work orders",
      href: "/customer/projects",
    },
    {
      label: "Workshop options",
      value: "—",
      note: "Available workshops depend on your job and location",
      href: "/customer/vendors",
    },
  ];

  return (
    <CustomerLayout title="Industrial Procurement Dashboard">
      {/* High-priority Action Alert for Ready Quotations */}
      {quotesReadyRequests.length > 0 && (
        <div className="rounded-2xl border border-teal-500/40 bg-teal-500/10 p-4 sm:p-5 text-slate-900 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-teal-500/20 p-2 text-[var(--ui-forest)] shrink-0">
                <AlertCircle className="size-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  Structured Quotes Ready for Review ({quotesReadyRequests.length})
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  RKISPro has reviewed matched workshop quotes for:{" "}
                  <strong>{quotesReadyRequests[0]?.projectTitle}</strong>
                </p>
              </div>
            </div>
            <Link
              href={`/customer/requests/${quotesReadyRequests[0]?.id}/quotes`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ui-forest)] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--ui-forest-hover)]"
            >
              <span>Compare Workshop Quotes</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {summaryCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className={`group rounded-2xl border p-4 transition-all hover:shadow-md ${
              card.highlight
                ? "border-teal-500 bg-teal-50/40 ring-1 ring-teal-500/30"
                : "border-slate-200 bg-white hover:border-teal-500/40"
            }`}
          >
            <span className="text-xs font-semibold text-[var(--ui-paper-muted)] group-hover:text-teal-700 transition-colors">
              {card.label}
            </span>
            <strong className="mt-2 block text-2xl font-black text-slate-900">
              {card.value}
            </strong>
            <p className="mt-1 text-xs text-[var(--ui-paper-muted)] line-clamp-1">{card.note}</p>
          </Link>
        ))}
      </div>

      <section className="ui-panel grid gap-4 p-4 sm:p-5" aria-labelledby="next-actions-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="ui-eyebrow">Operations queue</p>
            <h2 id="next-actions-title" className="mt-1 text-lg font-bold text-slate-900">What needs your attention</h2>
          </div>
          <span className="text-xs text-[var(--ui-paper-muted)]">Keep requirements moving with one clear next step.</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/customer/request/new" className="rounded-lg border border-dashed border-teal-300 bg-teal-50/50 p-3 transition hover:border-teal-500 hover:bg-teal-50">
            <span className="text-xs font-bold text-[var(--ui-forest)]">Start a requirement</span>
            <span className="mt-1 block text-xs text-[var(--ui-forest)]">Share a drawing, sketch or site photo.</span>
          </Link>
          <Link href="/customer/requests" className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 transition hover:border-teal-400 hover:bg-white">
            <span className="text-xs font-bold text-slate-800">Review requirements</span>
            <span className="mt-1 block text-xs text-[var(--ui-paper-muted)]">Check intake status and workshop quotes.</span>
          </Link>
          <Link href="/customer/projects" className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 transition hover:border-teal-400 hover:bg-white">
            <span className="text-xs font-bold text-slate-800">Check active work</span>
            <span className="mt-1 block text-xs text-[var(--ui-paper-muted)]">See milestone evidence and release actions.</span>
          </Link>
        </div>
      </section>

      {/* 4-Pillar Engineering & Procurement Launchers */}
      <div>
        <h2 className="text-xs font-black uppercase tracking-wider text-[var(--ui-paper-muted)] mb-3">
          Procurement & Engineering Workflows
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/customer/request/new"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-teal-500 hover:shadow-md"
          >
            <div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--ui-forest-soft)] text-[var(--ui-forest)] border border-[var(--ui-paper-line)]">
                <FileText className="size-5" />
              </div>
              <h3 className="mt-3.5 font-bold text-slate-900 group-hover:text-teal-600 transition-colors">
                Post Managed RFQ
              </h3>
              <p className="mt-1 text-xs text-[var(--ui-paper-muted)] leading-relaxed">
                Upload a PDF, sketch, photo or CAD file for structured workshop matching.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-bold text-[var(--ui-forest)]">
              <span>Start RFQ Wizard</span>
              <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          <Link
            href="/customer/estimator"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-teal-500 hover:shadow-md"
          >
            <div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--ui-forest-soft)] text-[var(--ui-forest)] border border-[var(--ui-paper-line)]">
                <Calculator className="size-5" />
              </div>
              <h3 className="mt-3.5 font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                Cost & Lead-Time Estimator
              </h3>
              <p className="mt-1 text-xs text-[var(--ui-paper-muted)] leading-relaxed">
                Get an indicative planning range for common fabrication and machining work.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-bold text-[var(--ui-forest)]">
              <span>Calculate Estimate</span>
              <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          <Link
            href="/customer/vendors"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-teal-500 hover:shadow-md"
          >
            <div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-slate-200">
                <Building2 className="size-5" />
              </div>
              <h3 className="mt-3.5 font-bold text-slate-900 group-hover:text-slate-700 transition-colors">
                Audited Contractor Directory
              </h3>
              <p className="mt-1 text-xs text-[var(--ui-paper-muted)] leading-relaxed">
                Browse approved workshops and filter by capability and city.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-bold text-slate-700">
              <span>Browse Workshops</span>
              <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          <Link
            href="/customer/quick-booking/new"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-amber-500 hover:shadow-md"
          >
            <div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                <Wrench className="size-5" />
              </div>
              <h3 className="mt-3.5 font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                Emergency Breakdown Visit
              </h3>
              <p className="mt-1 text-xs text-[var(--ui-paper-muted)] leading-relaxed">
                Share the breakdown context and location so the operations desk can review site support options.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-bold text-amber-600">
              <span>Book Field Service</span>
              <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        </div>
      </div>

      {/* Active Manufacturing Projects Strip */}
      {activeProjects.length > 0 && (
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Active Production Projects</h2>
              <p className="text-xs text-[var(--ui-paper-muted)]">
                Recorded milestone status, dimensional QC evidence, and tax invoice visibility.
              </p>
            </div>
            <Link
              href="/customer/projects"
              className="text-xs font-bold text-[var(--ui-forest)] hover:underline flex items-center gap-1"
            >
              <span>View All Projects</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {activeProjects.slice(0, 3).map((project) => (
              <div
                key={project.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--ui-forest)] bg-[var(--ui-forest-soft)] px-2 py-0.5 rounded border border-[var(--ui-paper-line)]">
                      {project.id.slice(0, 8)}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm">
                      {project.request?.projectTitle || "Custom Production Work Order"}
                    </h3>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--ui-paper-muted)]">
                    <span>
                      <strong>Contractor:</strong> {project.vendor?.companyName || "Audited Vendor"}
                    </span>
                    <span>•</span>
                    <span>
                      <strong>Value:</strong> ₹{Number(project.projectValue || 0).toLocaleString("en-IN")}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <ShieldCheck className="size-3.5" />
                      Three-gate QC active
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/customer/projects/${project.id}/invoice`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Receipt className="size-3.5 text-[var(--ui-paper-muted)]" />
                    <span>Tax Invoice</span>
                  </Link>
                  <Link
                    href={`/customer/projects/${project.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-forest)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--ui-forest-hover)]"
                  >
                    <span>Inspect Milestones</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Split Grid: Profile & Recent Managed RFQs */}
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Procurement Account</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="size-3" />
              Verified Buyer
            </span>
          </div>
          <div className="mt-3.5 grid gap-2.5 text-xs text-slate-600">
            <div className="flex justify-between py-1 border-b border-slate-50">
              <span className="text-[var(--ui-paper-muted)]">Authorized Contact:</span>
              <strong className="text-slate-900">{customer?.name}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-50">
              <span className="text-[var(--ui-paper-muted)]">Enterprise Entity:</span>
              <strong className="text-slate-900">{customer?.companyName}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-50">
              <span className="text-[var(--ui-paper-muted)]">Email:</span>
              <span className="text-slate-900 font-mono">{customer?.email}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-50">
              <span className="text-[var(--ui-paper-muted)]">Phone:</span>
              <span className="text-slate-900">{customer?.phone}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--ui-paper-muted)]">Primary Plant Location:</span>
              <span className="text-slate-900">{customer?.location}</span>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 id="requests" className="text-base font-bold text-slate-900">
                Recent Job Requirements
              </h2>
              <p className="text-xs text-[var(--ui-paper-muted)]">Live status of requirements in engineering intake.</p>
            </div>
            <Button href="/customer/request/new" className="text-xs py-1.5 px-3">
              + Post New
            </Button>
          </div>

          <div className="mt-3.5 grid gap-3">
            {requests.slice(0, 4).map((request) => {
              const hasQuotesReady = request.status === "quotes_ready";

              return (
                <div
                  className="rounded-xl border border-slate-200 p-3.5 transition hover:border-teal-500/50 hover:bg-slate-50/50"
                  key={request.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/customer/requests/${request.id}`}
                        className="font-bold text-slate-900 hover:text-[var(--ui-forest)] transition text-sm"
                      >
                        {request.projectTitle}
                      </Link>
                      <p className="mt-0.5 text-xs text-[var(--ui-paper-muted)]">
                        {request.serviceType} | {request.materialType} | {request.location}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {formatStatus(request.status)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs text-[var(--ui-paper-muted)]">
                      Target: {request.deadline} • Files: {request.drawingUrls?.length || 0}
                    </span>
                    {hasQuotesReady ? (
                      <Link
                        href={`/customer/requests/${request.id}/quotes`}
                        className="text-xs font-bold text-[var(--ui-forest)] hover:underline flex items-center gap-1"
                      >
                        <span>Compare Quotes</span>
                        <ArrowRight className="size-3" />
                      </Link>
                    ) : (
                      <Link
                        href={`/customer/requests/${request.id}`}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1"
                      >
                        <span>View Details</span>
                        <ArrowRight className="size-3" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}

            {requests.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <FileText className="mx-auto size-8 text-[var(--ui-paper-muted)]" />
                <h3 className="mt-2 text-sm font-bold text-slate-900">No Requirements Posted</h3>
                <p className="mt-1 text-xs text-[var(--ui-paper-muted)]">
                  Post your technical drawing or CAD file to receive suitable workshop matches.
                </p>
                <div className="mt-4">
                  <Button href="/customer/request/new" className="text-xs py-1.5 px-4">
                    Post Your First Requirement
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </CustomerLayout>
  );
}
