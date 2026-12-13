import { requireRole } from "@/lib/auth/require-role";
import { getAssignedRfqs } from "@/services/admin-assignment-service";
import Link from "next/link";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { WorkQueueRow, WorkspaceStatus } from "@/components/ui/WorkspaceQueue";
import { getAdminDashboardStats } from "@/services/admin-service";
import {
  FileText,
  Building2,
  Users,
  Coins,
  AlertTriangle,
  Clock,
  ArrowRight,
  ShieldCheck,
  Wrench,
  Layers,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await requireRole("admin");
  const [stats, myAssignments] = await Promise.all([
    getAdminDashboardStats(),
    getAssignedRfqs(session.id).catch(() => null)
  ]);
  const queueCards = [
    {
      label: "RFQ Intake Queue",
      value: stats.rfqIntakeQueue,
      note: "Review drawings & specifications",
      href: "/admin/requests?status=Pending",
      urgent: stats.rfqIntakeQueue > 0,
      icon: FileText,
      color: "teal",
    },
    {
      label: "Emergency Breakdown Visits",
      value: stats.quickBookingQueue,
      note: "Review site context and assign availability",
      href: "/admin/quick-bookings?status=pending",
      urgent: stats.quickBookingQueue > 0,
      icon: Wrench,
      color: "amber",
    },
    {
      label: "Vendor Matching Queue",
      value: stats.vendorMatchingQueue,
      note: "Match capability, location and approval status",
      href: "/admin/requests?status=Approved",
      urgent: false,
      icon: Layers,
      color: "teal",
    },
    {
      label: "Workshop Quote Review",
      value: stats.quoteReviewQueue,
      note: "Normalize BOM & margin before client view",
      href: "/admin/quotes?status=pending",
      urgent: stats.quoteReviewQueue > 0,
      icon: Clock,
      color: "indigo",
    },
    {
      label: "Workshop Audit Queue",
      value: stats.vendorVerificationQueue,
      note: "Physical machine & GST verification",
      href: "/admin/vendors?verificationStatus=pending",
      urgent: stats.vendorVerificationQueue > 0,
      icon: Building2,
      color: "blue",
    },
    {
      label: "Project Risk & Overdue QC",
      value: stats.projectRiskQueue,
      note: "Milestone delays & inspection blockers",
      href: "/admin/projects?queue=overdue",
      urgent: stats.projectRiskQueue > 0,
      icon: AlertTriangle,
      color: "rose",
    },
    {
      label: "Projects Awaiting QC Review",
      value: stats.qcReviewQueue,
      note: "Review milestone evidence and record the gate decision",
      href: "/admin/projects?queue=qc",
      urgent: stats.qcReviewQueue > 0,
      icon: ShieldCheck,
      color: "teal",
    },
    {
      label: "Pending Transactions",
      value: stats.paymentQueue,
      note: "Review pending entries in the finance ledger",
      href: "/admin/finance?status=pending",
      urgent: stats.paymentQueue > 0,
      icon: Coins,
      color: "emerald",
    },
  ];

  return (
    <AdminLayout title="Master Admin Dashboard">
      <div className="flex flex-wrap gap-3">
        <Link href="/admin/staff/access" className="btn-secondary">Manage team access</Link>
        <Link href="/admin/commercial?queue=all" className="btn-secondary">Open commercial workspace</Link>
        <Link href="/admin/operations?queue=awarded" className="btn-secondary">Review new project awards</Link>
      </div>
      {/* Top High-Level Network Health Bar */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Buying Entities</span>
            <Users className="size-4 text-[var(--ui-forest)]" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{stats.totalCustomers}</p>
          <p className="mt-1 text-xs text-[var(--ui-paper-muted)]">Registered engineering clients</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Approved Workshops</span>
            <Building2 className="size-4 text-[var(--ui-forest)]" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{stats.auditedVendors}</p>
          <p className="mt-1 text-xs text-[var(--ui-paper-muted)]">Approved workshops in the network</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Audits</span>
            <ShieldCheck className="size-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-amber-700">{stats.vendorVerificationQueue}</p>
          <p className="mt-1 text-xs text-[var(--ui-paper-muted)]">Awaiting shop-floor inspection</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Projects with Overdue Milestones</span>
            <AlertTriangle className="size-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-rose-700">
            {stats.projectRiskQueue}
          </p>
          <Link href="/admin/projects?queue=overdue" className="mt-1 block text-xs font-semibold text-[var(--ui-forest)] underline">Review overdue projects</Link>
        </div>
      </div>

      <section className="ui-panel grid gap-4 p-4 sm:p-5" aria-labelledby="my-queue-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="ui-eyebrow">Team ownership</p>
            <h2 id="my-queue-title" className="mt-1 text-lg font-bold text-slate-900">My assigned RFQs</h2>
          </div>
          <div className="flex flex-wrap gap-3 text-sm font-semibold text-[var(--ui-forest)]">
            <Link href="/admin/requests?ownership=unassigned" className="underline">Unassigned RFQs</Link>
            <Link href="/admin/work?view=mine" className="underline">My other queues</Link>
          </div>
        </div>
        {myAssignments === null ? (
          <p role="alert" className="text-sm text-red-800">Assigned RFQs are temporarily unavailable.</p>
        ) : myAssignments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">No RFQs are assigned to you.</p>
        ) : (
          <div className="grid gap-2">
            {myAssignments.map((rfq) => (
              <WorkQueueRow key={rfq.id} href={`/admin/requests/${rfq.id}`} title={rfq.project_title}
                owner="Assigned to you" status={<WorkspaceStatus><span className="capitalize">{rfq.status.replaceAll("_", " ")}</span></WorkspaceStatus>}
                nextAction="Open RFQ and check the latest activity"
              />
            ))}
          </div>
        )}
      </section>

      {/* Operational Action Queues (Interactive Grid) */}
      <div>
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3">
          Operational Queues &amp; Action Items
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {queueCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className={`group flex flex-col justify-between rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  card.urgent
                    ? "border-amber-400 bg-amber-50/30 ring-1 ring-amber-400/20"
                    : "border-slate-200 bg-white hover:border-teal-500/50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 group-hover:text-slate-900 transition-colors">
                      {card.label}
                    </span>
                    <div
                      className={`flex size-8 items-center justify-center rounded-lg ${
                        card.urgent ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Icon className="size-4" />
                    </div>
                  </div>
                  <strong className="mt-2 block text-3xl font-black text-slate-900">
                    {card.value}
                  </strong>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">{card.note}</p>
                </div>

                <div className="mt-4 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[var(--ui-forest)]">
                  <span>Open Operations Queue</span>
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </AdminLayout>
  );
}
