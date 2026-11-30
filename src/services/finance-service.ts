import { getSupabase } from "@/lib/db";
import type { CustomerRow } from "@/models/Customer";
import type { MarketplaceRequestRow } from "@/models/MarketplaceRequest";
import type { Payment, PaymentRow } from "@/models/Payment";
import type { Project, ProjectRow } from "@/models/Project";
import type { ProjectFinancial, ProjectFinancialRow } from "@/models/ProjectFinancial";
import type { VendorRow } from "@/models/Vendor";
import type { PaymentDirection, PaymentStatus, PaymentType, Role } from "@/types/auth";
import type { Json } from "@/types/supabase";

function mapPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    projectId: row.project_id,
    customerId: row.customer_id,
    vendorId: row.vendor_id,
    paymentType: row.payment_type,
    paymentDirection: row.payment_direction,
    amount: row.amount,
    status: row.status,
    paymentMethod: row.payment_method,
    referenceNumber: row.reference_number,
    refundedAmount: row.status === "refunded" ? Number(row.amount) : Number(row.refunded_amount ?? 0),
    releaseReference: row.release_reference ?? null,
    notes: row.notes,
    razorpayOrderId: row.razorpay_order_id,
    razorpayPaymentId: row.razorpay_payment_id,
    razorpaySignature: row.razorpay_signature,
    razorpayStatus: row.razorpay_status,
    failureReason: row.failure_reason,
    gatewayResponse: row.gateway_response,
    createdByRole: row.created_by_role,
    createdById: row.created_by_id,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapFinancial(row: ProjectFinancialRow): ProjectFinancial {
  return {
    id: row.id,
    projectId: row.project_id,
    projectValue: row.project_value,
    advanceReceived: row.advance_received,
    totalReceived: row.total_received,
    vendorPaid: row.vendor_paid,
    commissionPercentage: row.commission_percentage,
    commissionAmount: row.commission_amount,
    pendingCustomerBalance: row.pending_customer_balance,
    pendingVendorPayout: row.pending_vendor_payout,
    profitAmount: row.profit_amount,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    requestId: row.request_id,
    customerId: row.customer_id,
    vendorId: row.vendor_id,
    quoteId: row.quote_id,
    status: row.status,
    startDate: row.start_date,
    expectedDeliveryDate: row.expected_delivery_date,
    actualDeliveryDate: row.actual_delivery_date,
    projectValue: row.project_value,
    commissionPercentage: row.commission_percentage,
    commissionAmount: row.commission_amount,
    adminNotes: row.admin_notes,
    proformaInvoiceUrl: row.proforma_invoice_url ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function recalculateProjectFinancial(projectId: string) {
  const { data, error } = await getSupabase().rpc("refresh_project_finance", { pid: projectId });
  if (error) throw new Error(error.message);
  return mapFinancial(data as ProjectFinancialRow);
}

export async function createPayment(input: {
  projectId: string;
  paymentType: PaymentType;
  paymentDirection: PaymentDirection;
  amount: number;
  status: PaymentStatus;
  paymentMethod?: string | null;
  referenceNumber?: string | null;
  notes?: string | null;
  createdByRole: Role;
  createdById?: string | null;
  razorpayOrderId?: string | null;
}) {
  const supabase = getSupabase();
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", input.projectId)
    .single<ProjectRow>();

  if (projectError) throw new Error(projectError.message);

  const { data, error } = await supabase
    .from("payments")
    .insert({
      project_id: project.id,
      customer_id: project.customer_id,
      vendor_id: project.vendor_id,
      payment_type: input.paymentType,
      payment_direction: input.paymentDirection,
      amount: input.amount,
      status: input.status,
      payment_method: input.paymentMethod || null,
      reference_number: input.referenceNumber || null,
      notes: input.notes || null,
      razorpay_order_id: input.razorpayOrderId ?? null,
      created_by_role: input.createdByRole,
      created_by_id: input.createdById ?? null,
      paid_at: input.status === "paid" ? new Date().toISOString() : null
    })
    .select("*")
    .single<PaymentRow>();

  if (error) throw new Error(error.message);
  return mapPayment(data);
}

export async function recordManualReceipt(input: {
  projectId: string; paymentType: PaymentType; paymentDirection: PaymentDirection; amount: number;
  status: PaymentStatus; paymentMethod: string; referenceNumber: string; notes: string; createdById: string;
}) {
  const { data, error } = await getSupabase().rpc("record_receipt", {
    pid: input.projectId, kind: input.paymentType, direction: input.paymentDirection, amt: input.amount,
    state: input.status, method: input.paymentMethod, ref: input.referenceNumber, memo: input.notes, aid: input.createdById
  });
  if (error) throw new Error(error.message);
  return mapPayment(data as PaymentRow);
}

export async function updatePaymentRazorpayOrder(input: {
  paymentId: string;
  projectId: string;
  razorpayOrderId: string;
  gatewayResponse?: Json | null;
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("payments")
    .update({
      razorpay_order_id: input.razorpayOrderId,
      gateway_response: input.gatewayResponse ?? null,
      updated_at: new Date().toISOString()
    })
    .eq("id", input.paymentId)
    .eq("project_id", input.projectId)
    .eq("status", "pending")
    .select("*")
    .single<PaymentRow>();

  if (error) throw new Error(error.message);
  return mapPayment(data);
}

export async function markPaymentFailed(input: {
  paymentId: string;
  failureReason: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  gatewayResponse?: Json | null;
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("payments")
    .update({
      status: "failed",
      failure_reason: input.failureReason,
      razorpay_order_id: input.razorpayOrderId ?? undefined,
      razorpay_payment_id: input.razorpayPaymentId ?? undefined,
      razorpay_status: "failed",
      gateway_response: input.gatewayResponse ?? null,
      updated_at: new Date().toISOString()
    })
    .eq("id", input.paymentId)
    .neq("status", "paid")
    .select("*")
    .maybeSingle<PaymentRow>();

  if (error) throw new Error(error.message);
  return data ? mapPayment(data) : null;
}

export async function getPendingRazorpayPayment(input: {
  customerId: string;
  projectId: string;
  paymentType: PaymentType;
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .eq("customer_id", input.customerId)
    .eq("project_id", input.projectId)
    .eq("payment_type", input.paymentType)
    .eq("payment_method", "razorpay")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PaymentRow>();

  if (error) throw new Error(error.message);
  return data ? mapPayment(data) : null;
}

export async function getPaymentForCustomer(input: {
  paymentId: string;
  customerId: string;
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .eq("id", input.paymentId)
    .eq("customer_id", input.customerId)
    .maybeSingle<PaymentRow>();

  if (error) throw new Error(error.message);
  return data ? mapPayment(data) : null;
}

export async function getPaymentByRazorpayOrderId(orderId: string) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .eq("razorpay_order_id", orderId)
    .maybeSingle<PaymentRow>();

  if (error) throw new Error(error.message);
  return data ? mapPayment(data) : null;
}

export async function updatePaymentStatus(input: {
  paymentId: string;
  projectId: string;
  status: PaymentStatus;
  paymentMethod?: string | null;
  referenceNumber?: string | null;
  notes?: string | null;
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("payments")
    .update({
      status: input.status,
      payment_method: input.paymentMethod || null,
      reference_number: input.referenceNumber || null,
      notes: input.notes || null,
      paid_at: input.status === "paid" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString()
    })
    .eq("id", input.paymentId)
    .eq("project_id", input.projectId)
    .select("*")
    .single<PaymentRow>();

  if (error) throw new Error(error.message);
  return mapPayment(data);
}

export async function updatePaymentNotes(input: {
  paymentId: string;
  projectId: string;
  notes?: string | null;
}) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("payments")
    .update({
      notes: input.notes || null,
      updated_at: new Date().toISOString()
    })
    .eq("id", input.paymentId)
    .eq("project_id", input.projectId)
    .select("*")
    .single<PaymentRow>();

  if (error) throw new Error(error.message);
  return mapPayment(data);
}

export async function getProjectFinanceForRole(input: {
  projectId: string;
  role: "admin" | "customer" | "vendor";
  userId: string;
}) {
  const supabase = getSupabase();
  let query = supabase
    .from("projects")
    .select("*, vendors(*), customers(*), marketplace_requests(*)")
    .eq("id", input.projectId);

  if (input.role === "customer") query = query.eq("customer_id", input.userId);
  if (input.role === "vendor") query = query.eq("vendor_id", input.userId);

  const { data: project, error: projectError } = await query.maybeSingle<
    ProjectRow & { vendors: VendorRow | null; customers: CustomerRow | null; marketplace_requests: MarketplaceRequestRow | null }
  >();

  if (projectError || !project) return null;

  const [financialResult, paymentsResult] = await Promise.all([
    supabase.from("project_financials").select("*").eq("project_id", input.projectId).maybeSingle<ProjectFinancialRow>(),
    supabase.from("payments").select("*").eq("project_id", input.projectId).order("created_at", { ascending: false }).returns<PaymentRow[]>()
  ]);

  if (financialResult.error) throw new Error(financialResult.error.message);
  if (paymentsResult.error) throw new Error(paymentsResult.error.message);

  return {
    project: {
      ...mapProject(project),
      vendor: project.vendors
        ? { id: project.vendors.id, companyName: project.vendors.company_name, location: project.vendors.location }
        : null,
      customer: project.customers
        ? { id: project.customers.id, name: project.customers.name, companyName: project.customers.company_name }
        : null,
      request: project.marketplace_requests
        ? { id: project.marketplace_requests.id, projectTitle: project.marketplace_requests.project_title, serviceType: project.marketplace_requests.service_type }
        : null
    },
    financial: financialResult.data ? mapFinancial(financialResult.data) : await recalculateProjectFinancial(project.id),
    payments: paymentsResult.data.map(mapPayment)
  };
}

export async function getAdminFinance(filters: {
  projectId?: string;
  status?: PaymentStatus | "";
  paymentType?: PaymentType | "";
  dateFrom?: string;
  dateTo?: string;
}) {
  const supabase = getSupabase();
  let query = supabase
    .from("payments")
    .select("*, projects(*, marketplace_requests(*), customers(*), vendors(*))")
    .order("created_at", { ascending: false });

  if (filters.projectId) query = query.eq("project_id", filters.projectId);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.paymentType) query = query.eq("payment_type", filters.paymentType);
  if (filters.dateFrom) query = query.gte("created_at", filters.dateFrom);
  if (filters.dateTo) query = query.lte("created_at", filters.dateTo);

  const { data, error } = await query.returns<Array<PaymentRow & { projects: (ProjectRow & { marketplace_requests: MarketplaceRequestRow | null; customers: CustomerRow | null; vendors: VendorRow | null }) | null }>>();
  if (error) throw new Error(error.message);

  const { data: financialRows, error: financialError } = await supabase
    .from("project_financials")
    .select("*")
    .returns<ProjectFinancialRow[]>();

  if (financialError) throw new Error(financialError.message);

  const payments = data.map((row) => ({
    ...mapPayment(row),
    project: row.projects
      ? {
          id: row.projects.id,
          title: row.projects.marketplace_requests?.project_title ?? "Project",
          customer: row.projects.customers?.company_name ?? "Customer",
          vendor: row.projects.vendors?.company_name ?? "Vendor"
        }
      : null
  }));
  const financials = financialRows.map(mapFinancial);

  return {
    payments,
    stats: {
      totalProjectValue: financials.reduce((sum, item) => sum + Number(item.projectValue), 0),
      totalAdvances: financials.reduce((sum, item) => sum + Number(item.advanceReceived), 0),
      totalCommissions: financials.reduce((sum, item) => sum + Number(item.commissionAmount), 0),
      pendingVendorPayouts: financials.reduce((sum, item) => sum + Number(item.pendingVendorPayout), 0),
      revenueAnalytics: financials.reduce((sum, item) => sum + Number(item.profitAmount), 0),
      completedPayments: payments.filter((payment) => payment.status === "paid").length,
      pendingPayments: payments.filter((payment) => payment.status === "pending").length
    }
  };
}

export async function getVendorFinanceSummary(vendorId: string) {
  const supabase = getSupabase();
  const { data: payments, error } = await supabase
    .from("payments")
    .select("*, projects(*, marketplace_requests(*), customers(*), vendors(*))")
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false })
    .returns<Array<PaymentRow & { projects: (ProjectRow & { marketplace_requests: MarketplaceRequestRow | null; customers: CustomerRow | null; vendors: VendorRow | null }) | null }>>();

  if (error) throw new Error(error.message);

  const { data: projects, error: projectsError } = await supabase
    .from("projects")
    .select("id")
    .eq("vendor_id", vendorId)
    .returns<{ id: string }[]>();

  if (projectsError) throw new Error(projectsError.message);

  const projectIds = projects.map((p) => p.id);
  const { data: financialsRows, error: financialsError } = await supabase
    .from("project_financials")
    .select("*")
    .in("project_id", projectIds)
    .returns<ProjectFinancialRow[]>();

  if (financialsError && projectIds.length > 0) throw new Error(financialsError.message);

  const mappedPayments = payments.map((row) => ({
    ...mapPayment(row),
    project: row.projects
      ? {
          id: row.projects.id,
          title: row.projects.marketplace_requests?.project_title ?? "Project",
          customer: row.projects.customers?.company_name ?? "Customer",
          vendor: row.projects.vendors?.company_name ?? "Vendor"
        }
      : null
  }));

  const financials = (financialsRows || []).map(mapFinancial);
  const totalEarnings = financials.reduce((sum, f) => sum + Number(f.vendorPaid), 0);
  const pendingPayouts = financials.reduce((sum, f) => sum + Number(f.pendingVendorPayout), 0);
  const totalProjectValue = financials.reduce((sum, f) => sum + Number(f.projectValue), 0);

  return {
    payments: mappedPayments,
    stats: {
      totalEarnings,
      pendingPayouts,
      totalProjectValue
    }
  };
}

export async function recordVendorPayout(input: {
  projectId: string;
  vendorId: string;
  amount: number;
  referenceNumber: string;
  releaseReference: string;
  adminId: string;
}) {
  const { data, error } = await getSupabase().rpc("record_payout", {
    pid: input.projectId, vid: input.vendorId, amt: input.amount, bank_ref: input.referenceNumber,
    release_ref: input.releaseReference, aid: input.adminId
  });
  if (error) throw new Error(error.message);
  return mapPayment(data as PaymentRow);
}
