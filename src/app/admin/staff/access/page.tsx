import { redirect } from "next/navigation";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getAdminFromCookie } from "@/lib/auth";
import { departments, isDepartment, type StaffAccess } from "@/lib/auth/staff-access";
import { getSupabase } from "@/lib/db";

type Member = { id: string; name: string; email: string; access: StaffAccess | null };

async function saveAccess(form: FormData) {
  "use server";
  const actor = await getAdminFromCookie();
  if (!actor) redirect("/admin/staff");
  const member = String(form.get("member") ?? "");
  const team = String(form.get("department") ?? "");
  const level = String(form.get("level") ?? "");
  if (!isDepartment(team) || !["staff", "lead", "none"].includes(level)
    || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(member)) {
    redirect("/admin/staff/access?result=error");
  }
  const { data, error } = await getSupabase().rpc("set_staff_department", { actor: actor.id, member, team, permission: level === "none" ? null : level });
  redirect(data && !error ? "/admin/staff/access?result=saved" : "/admin/staff/access?result=error");
}

export default async function TeamAccessPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const actor = await getAdminFromCookie();
  if (!actor) redirect("/admin/staff");
  const { result } = await searchParams;
  const { data, error } = await getSupabase().rpc("staff_roster", { actor: actor.id });
  if (error || !data) throw new Error("Unable to load staff roster");
  const roster = data as unknown as Member[];
  return (
    <AdminLayout title="Team access">
      <p className="text-sm text-muted">Assign Staff or Lead access to verified accounts for the five departments.</p>
      {result === "saved" && <p role="status" className="ui-panel p-4 text-sm">Department access saved.</p>}
      {result === "error" && <p role="alert" className="ui-panel p-4 text-sm text-red-800">Access could not be saved. Confirm the staff account is active and verified.</p>}
      {roster.map((member) => (
        <Card key={member.id} className="grid gap-3">
          <div>
            <h2 className="font-semibold">{member.name}{member.access?.master ? " · Master Admin" : ""}</h2>
            <p className="break-all text-sm text-muted">{member.email}</p>
          </div>
          {!member.access && <p className="text-sm text-muted">This staff account is unverified or inactive.</p>}
          {member.access && Object.entries(departments).map(([key, label]) => {
            if (!isDepartment(key)) return null;
            return (
              <form key={key} action={saveAccess} className="flex flex-wrap items-end gap-2 border-t border-line pt-2">
                <input type="hidden" name="member" value={member.id} />
                <input type="hidden" name="department" value={key} />
                <label className="grid min-w-48 gap-1 text-sm font-semibold">
                  {label}
                  <select name="level" defaultValue={member.access?.departments[key] ?? "none"} className="min-h-11 rounded-md border border-line bg-white px-3">
                    <option value="none">No access</option>
                    <option value="staff">Staff</option>
                    <option value="lead">Lead</option>
                  </select>
                </label>
                <Button type="submit" variant="secondary">Save access</Button>
              </form>
            );
          })}
        </Card>
      ))}
    </AdminLayout>
  );
}
