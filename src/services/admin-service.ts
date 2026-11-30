import { getSupabase } from "@/lib/db";
import type { AdminRow } from "@/models/Admin";
import type { MarketplaceRequestStatus, PaymentStatus, VendorQuoteStatus, VendorStatus } from "@/types/auth";

async function countCustomers() {
  const supabase = getSupabase();
  const { count, error } = await supabase.from("customers").select("id", { count: "exact", head: true });

  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function countVendors(status?: VendorStatus) {
  const supabase = getSupabase();
  let query = supabase.from("vendors").select("id", { count: "exact", head: true });

  if (status) query = query.eq("status", status);

  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function countMarketplaceRequests(status: MarketplaceRequestStatus) {
  const supabase = getSupabase();
  const { count, error } = await supabase
    .from("marketplace_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", status);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function countVendorQuotes(status: VendorQuoteStatus) {
  const supabase = getSupabase();
  const { count, error } = await supabase
    .from("vendor_quotes")
    .select("id", { count: "exact", head: true })
    .eq("status", status);

  if (error) throw new Error(error.message);
  return count ?? 0;
}



async function countPayments(status: PaymentStatus) {
  const supabase = getSupabase();
  const { count, error } = await supabase
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("status", status);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function countOverdueMilestones() {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("project_milestones")
    .select("project_id, projects!inner(status)")
    .is("completed_at", null)
    .lt("due_date", new Date().toISOString())
    .eq("projects.status", "in_progress");

  if (error) throw new Error(error.message);
  return new Set(data.map((m: { project_id: string }) => m.project_id)).size;
}

async function countMilestones(status: "in_review") {
  const supabase = getSupabase();
  const { count, error } = await supabase
    .from("project_milestones")
    .select("id", { count: "exact", head: true })
    .eq("status", status);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function countPendingQuickBookings() {
  const supabase = getSupabase();
  const { count, error } = await supabase
    .from("quick_bookings")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  if (error) return 0;
  return count ?? 0;
}

export async function getAdminDashboardStats() {
  const [
    totalCustomers,
    totalVendors,
    auditedVendors,
    pendingVendorApprovals,
    rfqIntakeQueue,
    vendorMatchingQueue,
    quoteReviewQueue,
    projectRiskQueue,
    paymentQueue,
    quickBookingQueue,
    qcReviewQueue
  ] = await Promise.all([
    countCustomers(),
    countVendors(),
    countVendors("Approved"),
    countVendors("Pending"),
    countMarketplaceRequests("Pending"),
    countMarketplaceRequests("Approved"),
    countVendorQuotes("pending"),
    countOverdueMilestones(),
    countPayments("pending"),
    countPendingQuickBookings(),
    countMilestones("in_review")
  ]);

  return {
    totalCustomers,
    totalVendors,
    auditedVendors,
    pendingVendorApprovals,
    rfqIntakeQueue,
    vendorMatchingQueue,
    quoteReviewQueue,
    vendorVerificationQueue: pendingVendorApprovals,
    projectRiskQueue,
    paymentQueue,
    quickBookingQueue,
    qcReviewQueue
  };
}

export async function getAdmins() {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("admins").select("*").returns<AdminRow[]>();

  if (error) throw new Error(error.message);
  return data;
}
