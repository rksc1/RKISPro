import { cache } from "react";
import { getSupabase } from "@/lib/db";
import { getProfileById, isBlockedProfile } from "@/services/auth-service";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  CUSTOMER_COOKIE,
  VENDOR_COOKIE,
  cookieByRole,
  signSession,
  verifySession
} from "@/lib/session";
import type { Role, SessionPayload } from "@/types/auth";
import type { StaffAccess } from "@/lib/auth/staff-access";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 7
};

export async function setRoleCookie(payload: SessionPayload) {
  const token = await signSession(payload);
  const cookieStore = await cookies();
  cookieStore.delete(CUSTOMER_COOKIE);
  cookieStore.delete(VENDOR_COOKIE);
  cookieStore.delete(ADMIN_COOKIE);
  cookieStore.set(cookieByRole[payload.role], token, cookieOptions);
}

export async function clearRoleCookie(role: Role) {
  const cookieStore = await cookies();
  cookieStore.delete(cookieByRole[role]);
}

async function activeMember(session: SessionPayload | null, role: "customer" | "vendor") {
  if (session?.role !== role || !session.emailConfirmedAt || !session.profileId) return null;
  const profile = await getProfileById(session.profileId);
  if (!profile || profile.role !== role || isBlockedProfile(profile)) return null;
  const db = getSupabase();
  if (role === "vendor") {
    const { data } = await db.from("vendors").select("id,status,is_suspended").eq("id", session.id).eq("profile_id", profile.id).maybeSingle();
    return data && !data.is_suspended && data.status !== "Inactive" && data.status !== "Rejected" ? session : null;
  }
  const { data } = await db.from("customers").select("id").eq("id", session.id).eq("profile_id", profile.id).maybeSingle();
  return data ? session : null;
}

export async function getCustomerFromCookie() {
  const cookieStore = await cookies();
  const session = await verifySession(cookieStore.get(CUSTOMER_COOKIE)?.value);
  return activeMember(session, "customer");
}

export async function getVendorFromCookie() {
  const cookieStore = await cookies();
  const session = await verifySession(cookieStore.get(VENDOR_COOKIE)?.value);
  return activeMember(session, "vendor");
}

export const getStaffFromCookie = cache(async () => {
  const cookieStore = await cookies();
  const session = await verifySession(cookieStore.get(ADMIN_COOKIE)?.value);
  if (session?.role !== "admin" || !session.profileId || !session.emailConfirmedAt) return null;
  const [profile, binding] = await Promise.all([
    getProfileById(session.profileId),
    getSupabase().from("admins").select("id").eq("id", session.id).eq("auth_user_id", session.profileId).maybeSingle()
  ]);
  if (!binding.data || profile?.role !== "admin" || profile.status !== "active") return null;
  const { data, error } = await getSupabase().rpc("staff_access", { member: session.id });
  if (error) throw new Error("Unable to verify staff workspace access");
  if (!data) return null;
  return { session, access: data as unknown as StaffAccess };
});

export const getAdminFromCookie = cache(async () => {
  const staff = await getStaffFromCookie();
  return staff?.access.master ? staff.session : null;
});

export async function getCurrentSessionFromCookie() {
  const [customer, vendor, admin] = await Promise.all([
    getCustomerFromCookie(),
    getVendorFromCookie(),
    getAdminFromCookie()
  ]);

  return customer ?? vendor ?? admin;
}
