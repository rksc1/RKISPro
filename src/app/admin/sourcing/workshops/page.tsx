import { redirect } from "next/navigation";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { WorkSummary, WorkspaceNotice, WorkspaceStatus, workspaceOwner } from "@/components/ui/WorkspaceQueue";
import { getStaffFromCookie } from "@/lib/auth";
import { staffWorkspaceLinks } from "@/lib/auth/staff-access";
import { getSupabase } from "@/lib/db";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Workshop = { id: string; company_name: string; location: string; assigned_to: string | null; verified_badge: string | null; audit_note: string | null };
type Member = { id: string; name: string };

async function updateWorkshop(form: FormData) {
  "use server";
  const staff = await getStaffFromCookie();
  if (!staff || (!staff.access.master && !staff.access.departments.sourcing)) redirect("/admin/staff");
  const target = String(form.get("target") ?? "");
  const action = String(form.get("action") ?? "");
  const owner = String(form.get("owner") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const page = String(form.get("page") ?? "");
  const query = new URLSearchParams({ page: /^\d{1,4}$/.test(page) ? page : "1", result: "error" });
  if (uuid.test(target) && ((action === "assign" && (owner === "none" || uuid.test(owner))) ||
    (action === "followup" && note.length >= 1 && note.length <= 1000))) {
    const { data, error } = await getSupabase().rpc("sourcing_audit_update", {
      actor: staff.session.id, target, action, owner: action === "assign" && owner !== "none" ? owner : null, note
    });
    if (data && !error) query.set("result", "saved");
  }
  redirect(`/admin/sourcing/workshops?${query}`);
}

export default async function SourcingWorkshopsPage({ searchParams }: { searchParams: Promise<{ page?: string; result?: string }> }) {
  const staff = await getStaffFromCookie();
  if (!staff) redirect("/auth?mode=login");
  if (!staff.access.master && !staff.access.departments.sourcing) redirect("/admin/staff");
  const canAssign = staff.access.master || staff.access.departments.sourcing === "lead";
  const params = await searchParams;
  const requestedPage = Number(params.page);
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000 ? requestedPage : 1;
  const actor = staff.session.id;
  const db = getSupabase();
  const [rows, roster] = await Promise.all([
    db.rpc("sourcing_workshops", { actor, page_offset: (page - 1) * 30 }),
    canAssign ? db.rpc("sourcing_roster", { actor }) : null
  ]);
  if (rows.error || roster?.error) throw new Error("Unable to load workshop verification queue");
  const workshops = (rows.data ?? []) as unknown as Workshop[];
  const members = (roster?.data ?? []) as unknown as Member[];

  return (
    <PortalShell title="Workshop verification" sidebarTitle="Workshop & Sourcing" role="admin" userId={actor}
      showNotifications={staff.access.master} links={staffWorkspaceLinks(staff.access)}>
      <div><Button href="/admin/sourcing" variant="secondary">Back to sourcing</Button></div>
      <p className="text-sm text-muted">Coordinate physical audits for workshops awaiting verification. Record scheduling and follow-up here. Final clearance uses the existing audit process.</p>
      {params.result === "saved" && <WorkspaceNotice>Workshop follow-up updated.</WorkspaceNotice>}
      {params.result === "error" && <WorkspaceNotice error>The update could not be saved. Check ownership and current verification status.</WorkspaceNotice>}
      {workshops.length === 0 && <Card><p className="text-sm text-muted">No pending workshops in your verification queue.</p></Card>}
      {workshops.slice(0, 30).map((workshop) => (
        <Card key={workshop.id} className="grid gap-3">
          <div>
            <h2 className="break-words font-bold">{workshop.company_name}</h2>
            <p className="text-sm text-muted">{workshop.location} · {workshop.verified_badge ?? "No tier recorded"}</p>
          </div>
          <WorkSummary owner={workspaceOwner(workshop.assigned_to, actor, members)}
            status={<WorkspaceStatus tone="attention">Awaiting verification</WorkspaceStatus>}
            nextAction="Coordinate the physical audit or record a blocker"
          />
          {workshop.audit_note && <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm"><strong>Latest follow-up</strong><br />{workshop.audit_note}</p>}
          {canAssign && <form action={updateWorkshop} className="workspace-owner">
            <input type="hidden" name="action" value="assign" /><input type="hidden" name="target" value={workshop.id} /><input type="hidden" name="page" value={page} />
            <label className="grid gap-1 text-sm font-semibold">Audit coordinator
              <select name="owner" defaultValue={workshop.assigned_to ?? "none"} className="ui-control w-full">
                <option value="none">Unassigned</option>
                {workshop.assigned_to && !members.some((member) => member.id === workshop.assigned_to) &&
                  <option value={workshop.assigned_to} disabled>Outside sourcing roster</option>}
                {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
              </select>
            </label>
            <Button type="submit" variant="secondary">Save coordinator</Button>
          </form>}
          <form action={updateWorkshop} className="grid gap-2 border-t border-line pt-3">
            <input type="hidden" name="action" value="followup" /><input type="hidden" name="target" value={workshop.id} /><input type="hidden" name="page" value={page} />
            <label className="grid gap-1 text-sm font-semibold">Audit follow-up
              <textarea name="note" required rows={2} maxLength={1000} placeholder="Site visit date, owner, or verification blocker" className="rounded-lg border border-line p-3" />
            </label>
            <div><Button type="submit">Record follow-up</Button></div>
          </form>
        </Card>
      ))}
      <nav aria-label="Workshop verification pages" className="flex gap-2">
        {page > 1 && <Button variant="secondary" href={`/admin/sourcing/workshops?page=${page - 1}`}>Previous</Button>}
        {workshops.length > 30 && page < 1000 && <Button variant="secondary" href={`/admin/sourcing/workshops?page=${page + 1}`}>Next</Button>}
      </nav>
    </PortalShell>
  );
}
