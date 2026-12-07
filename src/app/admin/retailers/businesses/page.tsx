import Link from "next/link";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { formatDate } from "@/lib/retail/format";
import { ADMIN_SCAN_LIMIT } from "@/lib/retail/queries";
import { requireAdmin } from "@/lib/retail/server-deps";
import { COLLECTIONS, type RetailBusiness, type RetailMembership } from "@/lib/retail/types";

export default async function BusinessesPage() {
  const { deps } = await requireAdmin();
  const [businesses, memberships] = await Promise.all([
    deps.db.query<RetailBusiness>(COLLECTIONS.businesses, { limit: ADMIN_SCAN_LIMIT }),
    deps.db.query<RetailMembership>(COLLECTIONS.memberships, { limit: ADMIN_SCAN_LIMIT }),
  ]);
  const activeMembers = new Map<string, number>();
  for (const doc of memberships) {
    if (doc.data.status === "active")
      activeMembers.set(doc.data.businessId, (activeMembers.get(doc.data.businessId) ?? 0) + 1);
  }
  const sorted = businesses.sort((a, b) => a.data.name.localeCompare(b.data.name));

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Businesses"
        intro={<p>Approved businesses. Approval doesn&apos;t mean a business stocks Berry Fuse.</p>}
      />
      {sorted.length === 0 ? (
        <EmptyState>No businesses yet. Approve an inquiry to create one.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="portal-table min-w-[720px]">
            <thead>
              <tr>
                <th scope="col">Business</th>
                <th scope="col">Location</th>
                <th scope="col">Status</th>
                <th scope="col">Portal users</th>
                <th scope="col">Setup</th>
                <th scope="col">Approved</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((doc) => (
                <tr key={doc.id}>
                  <td>
                    <Link href={`/admin/retailers/businesses/${doc.id}`} className="font-bold">
                      {doc.data.name}
                    </Link>
                    {doc.data.stockistStatus === "active" ? (
                      <span className="ml-2">
                        <StatusPill tone="ink">Stockist</StatusPill>
                      </span>
                    ) : null}
                  </td>
                  <td>
                    {doc.data.city}, {doc.data.state}
                  </td>
                  <td>
                    <StatusPill tone={doc.data.status === "active" ? "plain" : "warn"}>{doc.data.status}</StatusPill>
                  </td>
                  <td>{activeMembers.get(doc.id) ?? 0}</td>
                  <td>{doc.data.onboardingStep === "done" ? "Complete" : `At ${doc.data.onboardingStep}`}</td>
                  <td>{formatDate(doc.data.approvedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
