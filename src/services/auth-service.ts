import { getSupabase } from "@/lib/db";
import type { CustomerRow } from "@/models/Customer";
import type { VendorRow } from "@/models/Vendor";
import type { Role } from "@/types/auth";

export type AuthProfile = {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  companyName: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  status: string;
  createdAt: string;
};

type ProfileRow = {
  id: string;
  email: string | null;
  role: Role;
  full_name: string | null;
  company_name: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  status: string | null;
  created_at: string;
};

const blockedStatuses = new Set(["suspended", "inactive", "rejected"]);

function profileClient() {
  return getSupabase() as unknown as {
    from: (table: string) => {
      select: (columns: string) => {
        eq: (column: string, value: string) => {
          maybeSingle: <T>() => Promise<{ data: T | null; error: { message: string } | null }>;
        };
      };
      upsert: (value: Record<string, unknown>, options?: Record<string, unknown>) => {
        select: (columns: string) => {
          maybeSingle: <T>() => Promise<{ data: T | null; error: { message: string } | null }>;
        };
      };
    };
  };
}

function mapProfile(row: ProfileRow): AuthProfile {
  return {
    id: row.id,
    email: row.email ?? "",
    role: row.role,
    fullName: row.full_name ?? row.email ?? "RKISPro User",
    companyName: row.company_name,
    phone: row.phone,
    city: row.city,
    state: row.state,
    status: row.status ?? "active",
    createdAt: row.created_at
  };
}

export function isBlockedProfile(profile: AuthProfile) {
  return blockedStatuses.has(profile.status);
}

export async function getProfileById(id: string) {
  const inspector = await getSupabase().rpc("is_qc_identity", { pid: id });
  if (inspector.error) throw new Error("Unable to verify marketplace identity");
  if (inspector.data) return null;
  const { data, error } = await profileClient()
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle<ProfileRow>();

  if (error) throw new Error(`Profile lookup failed: ${error.message}`);
  if (!data) return null;
  return mapProfile(data);
}

export async function getProfileByEmail(email: string) {
  const { data, error } = await profileClient()
    .from("profiles")
    .select("*")
    .eq("email", email.toLowerCase())
    .maybeSingle<ProfileRow>();

  if (error) throw new Error(`Profile lookup failed: ${error.message}`);
  if (!data) return null;
  return mapProfile(data);
}

export async function syncProfile(input: {
  authUserId: string;
  email: string;
  role: "customer" | "vendor" | "admin";
  fullName: string;
  companyName?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  status?: string;
  isApproved?: boolean;
}) {
  const { data, error } = await profileClient()
    .from("profiles")
    .upsert({
      id: input.authUserId,
      email: input.email.toLowerCase(),
      role: input.role,
      full_name: input.fullName,
      company_name: input.companyName ?? null,
      phone: input.phone ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      is_verified: false,
      is_approved: input.isApproved ?? input.role === "customer",
      status: input.status ?? (input.role === "vendor" ? "pending" : "active"),
      updated_at: new Date().toISOString()
    }, { onConflict: "id" })
    .select("*")
    .maybeSingle<ProfileRow>();

  if (error) throw new Error(error.message);
  return data ? mapProfile(data) : null;
}

/**
 * Links a Supabase Auth user to an existing, pre-approved admin record.
 * Admin access is never provisioned from metadata alone; the email must
 * already exist in public.admins and any existing link must match exactly.
 */
export async function ensureAdminProfile(authUserId: string, email: string, fullName: string) {
  const supabase = getSupabase();
  const normalizedEmail = email.toLowerCase();
  const { data: admin, error } = await supabase
    .from("admins")
    .select("id,name,email,auth_user_id")
    .eq("email", normalizedEmail)
    .maybeSingle<{ id: string; name: string; email: string; auth_user_id: string | null }>();

  if (error) throw new Error(`Admin lookup failed: ${error.message}`);
  if (!admin || (admin.auth_user_id && admin.auth_user_id !== authUserId)) return null;
  const existingProfile = await getProfileById(authUserId);
  if (existingProfile && (isBlockedProfile(existingProfile) ||
      (existingProfile.role === "admin" && existingProfile.status !== "active"))) return null;

  if (!admin.auth_user_id) {
    const { data: linked, error: linkError } = await supabase
      .from("admins")
      .update({ auth_user_id: authUserId })
      .eq("id", admin.id)
      .is("auth_user_id", null)
      .select("id")
      .maybeSingle();
    if (linkError || !linked) return null;
  }

  return syncProfile({
    authUserId,
    email: normalizedEmail,
    role: "admin",
    fullName: admin.name || fullName,
    status: "active",
    isApproved: true
  });
}

export async function resolveRoleAccount(profile: AuthProfile) {
  const supabase = getSupabase();
  const inspector = await supabase.rpc("is_qc_identity", { pid: profile.id });
  if (inspector.error || inspector.data) return null;
  const email = profile.email.toLowerCase();

  if (profile.role === "customer") {
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("email", email)
      .maybeSingle<CustomerRow & { profile_id: string | null }>();

    if (error || !data) return null;
    if (data.profile_id && data.profile_id !== profile.id) return null;
    if (!data.profile_id) {
      const linked = await supabase.from("customers").update({ profile_id: profile.id })
        .eq("id", data.id).is("profile_id", null).select("id").maybeSingle();
      if (!linked.data) return null;
    }
    return { id: data.id, name: data.name, email: data.email, role: profile.role } as const;
  }

  if (profile.role === "vendor") {
    const { data, error } = await supabase
      .from("vendors")
      .select("*")
      .eq("email", email)
      .maybeSingle<VendorRow & { profile_id: string | null }>();

    if (error || !data) return null;
    if (data.profile_id && data.profile_id !== profile.id) return null;
    if (!data.profile_id) {
      const linked = await supabase.from("vendors").update({ profile_id: profile.id })
        .eq("id", data.id).is("profile_id", null).select("id").maybeSingle();
      if (!linked.data) return null;
    }
    return { id: data.id, name: data.full_name ?? data.owner_name ?? data.company_name, email: data.email, role: profile.role } as const;
  }

  if (profile.role !== "admin" || profile.status !== "active") return null;
  const { data: admin, error } = await supabase.from("admins").select("id,name,email,auth_user_id")
    .eq("email", email).maybeSingle<{ id: string; name: string; email: string; auth_user_id: string | null }>();
  if (error) throw new Error(error.message);
  if (!admin || (admin.auth_user_id && admin.auth_user_id !== profile.id)) return null;
  if (!admin.auth_user_id) {
    const { data: linked } = await supabase.from("admins").update({ auth_user_id: profile.id })
      .eq("id", admin.id).is("auth_user_id", null).select("id").maybeSingle();
    if (!linked) return null;
  }
  return { id: admin.id, name: admin.name, email: admin.email, role: profile.role } as const;
}
