import { requireRole } from "@/lib/auth/require-role";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { VendorTypeBadge } from "@/components/ui/VendorTypeBadge";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { getVendors } from "@/services/vendor-service";
import type { VendorStatus, VendorType, VendorVerificationStatus } from "@/types/auth";

export const dynamic = "force-dynamic";

export default async function AdminVendorsPage({
  searchParams
}: {
  searchParams: Promise<{ location?: string; services?: string; machinery?: string; vendorType?: VendorType | ""; verificationStatus?: VendorVerificationStatus | ""; city?: string }>;
}) {
  await requireRole("admin");
  const filters = await searchParams;
  const vendors = await getVendors(filters);

  return (
    <AdminLayout title="Vendor management">
      <Card>
        <form className="grid gap-4 md:grid-cols-6" action="/admin/vendors">
          <Input label="City" name="city" defaultValue={filters.city ?? ""} />
          <Input label="Services" name="services" defaultValue={filters.services ?? ""} />
          <Input label="Machinery" name="machinery" defaultValue={filters.machinery ?? ""} />
          <label className="grid gap-1.5 text-sm font-semibold text-ink">
            Type
            <select className="min-h-11 rounded-md border border-line bg-white px-3" name="vendorType" defaultValue={filters.vendorType ?? ""}>
              <option value="">All</option>
              <option value="individual">Individual</option>
              <option value="company">Company</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-ink">
            Verification
            <select className="min-h-11 rounded-md border border-line bg-white px-3" name="verificationStatus" defaultValue={filters.verificationStatus ?? ""}>
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <div className="flex items-end">
            <Button type="submit" className="w-full">Filter</Button>
          </div>
        </form>
      </Card>
      <div className="grid gap-3 lg:hidden">
        {vendors.map((vendor) => (
          <Card key={vendor.id}>
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="break-words font-semibold">{vendor.companyName}</h2>
                <StatusBadge status={vendor.status} />
              </div>
              <p className="break-words text-sm text-muted">{vendor.city ?? vendor.location} · Verification: {vendor.verificationStatus}</p>
              <Button href={`/admin/vendors/${vendor.id}`} variant="secondary">Review workshop</Button>
            </div>
          </Card>
        ))}
        {vendors.length === 0 && <Card><p className="text-sm text-muted">No vendors found.</p></Card>}
      </div>
      <Card className="hidden lg:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase text-muted">
                <th className="p-3">Vendor</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Capabilities</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((vendor) => (
                <tr className="border-b border-line align-top" key={vendor.id}>
                  <td className="grid gap-1 p-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <strong>{vendor.companyName}</strong>
                      <VerifiedBadge badge={vendor.verifiedBadge} size="sm" />
                    </div>
                    <VendorTypeBadge type={vendor.vendorType} />
                    <span className="text-muted">{vendor.ownerName}</span>
                    <span className="text-muted">{vendor.city ?? vendor.location}</span>
                  </td>
                  <td className="grid gap-1 p-3">
                    <span>{vendor.email}</span>
                    <span className="text-muted">{vendor.phone}</span>
                    <span className="text-muted">{vendor.gstNumber}</span>
                  </td>
                  <td className="grid gap-1 p-3">
                    <span>{vendor.services}</span>
                    <span className="text-muted">{vendor.machinery || "No machinery listed"}</span>
                    <span className="text-muted">{vendor.capacity}</span>
                    <span className="text-muted">Verification: {vendor.verificationStatus}</span>
                  </td>
                  <td className="p-3"><StatusBadge status={vendor.status} /></td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      <Button href={`/admin/vendors/${vendor.id}`} variant="secondary">View</Button>
                      {(["Approved", "Rejected", "Inactive", "Pending"] as VendorStatus[]).map((status) => (
                        <form action={`/api/admin/vendors/${vendor.id}/status`} method="post" key={status}>
                          <input type="hidden" name="status" value={status} />
                          <button className="rounded-md border border-line bg-white px-3 py-2 text-xs font-bold hover:border-brand" type="submit">
                            {status}
                          </button>
                        </form>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {vendors.length === 0 ? (
                <tr>
                  <td className="p-3 text-muted" colSpan={5}>No vendors found.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </AdminLayout>
  );
}
