import { redirect } from "next/navigation";
import { getStaffFromCookie } from "@/lib/auth";
import { PortalShell } from "@/components/layout/PortalShell";
import { Card } from "@/components/ui/Card";

export default async function StaffLanding() {
  const staff = await getStaffFromCookie();
  if (!staff) redirect("/auth?mode=login");
  if (staff.access.master) redirect("/admin/dashboard");
  if (staff.access.departments.commercial) redirect("/admin/commercial");
  if (staff.access.departments.sourcing) redirect("/admin/sourcing");
  if (staff.access.departments.operations) redirect("/admin/operations");
  if (staff.access.departments.quality) redirect("/admin/quality");
  if (staff.access.departments.finance) redirect("/admin/finance/workspace");

  return (
    <PortalShell title="Staff workspace" sidebarTitle="RKISPro Staff" role="admin" userId={staff.session.id} links={[]} showNotifications={false}>
      <Card>
        <h2 className="font-semibold">No active workspace yet</h2>
        <p className="mt-2 text-sm text-muted">Ask your Master Admin to confirm your department access and rollout status.</p>
      </Card>
    </PortalShell>
  );
}
