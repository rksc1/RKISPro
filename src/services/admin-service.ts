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

async function countPendingVerification() {
  const { count, error } = await getSupabase().from("vendors")
    .select("id", { count: "exact", head: true }).eq("verification_status", "pending");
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

export async function getProjectQueueIds(queue: "overdue" | "qc") {
  const supabase = getSupabase();
  const ids = new Set<string>();
  const now = new Date().toISOString();
  for (let start = 0; ; start += 500) {
    const query = supabase.from("project_milestones").select("project_id, projects!inner(status)")
      .order("id").range(start, start + 499);
    const { data, error } = await (queue === "qc" ? query.eq("status", "in_review") :
      query.is("completed_at", null).lt("due_date", now).eq("projects.status", "in_progress"));
    if (error) throw new Error(error.message);
    for (const item of data ?? []) ids.add(item.project_id);
    if (!data || data.length < 500) return ids;
  }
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
    vendorVerificationQueue,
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
    countPendingVerification(),
    countMarketplaceRequests("Pending"),
    countMarketplaceRequests("Approved"),
    countVendorQuotes("pending"),
    getProjectQueueIds("overdue").then((ids) => ids.size),
    countPayments("pending"),
    countPendingQuickBookings(),
    getProjectQueueIds("qc").then((ids) => ids.size)
  ]);

  return {
    totalCustomers,
    totalVendors,
    auditedVendors,
    rfqIntakeQueue,
    vendorMatchingQueue,
    quoteReviewQueue,
    vendorVerificationQueue,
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
