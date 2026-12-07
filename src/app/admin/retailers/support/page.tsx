import Link from "next/link";
import { SupportStatusForm } from "@/components/retailers/admin-forms";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { labelFor, SUPPORT_STATUSES } from "@/lib/retail/constants";
import { formatDateTimeShort } from "@/lib/retail/format";
import { ADMIN_SCAN_LIMIT } from "@/lib/retail/queries";
import { requireAdmin } from "@/lib/retail/server-deps";
import { COLLECTIONS, type RetailBusiness, type RetailSupportRequest } from "@/lib/retail/types";

const ORDER = ["open", "in-progress", "closed"];

export default async function AdminSupportPage() {
  const { deps } = await requireAdmin();
  const [requests, businesses] = await Promise.all([
    deps.db.query<RetailSupportRequest>(COLLECTIONS.support, { limit: ADMIN_SCAN_LIMIT }),
    deps.db.query<RetailBusiness>(COLLECTIONS.businesses, { limit: ADMIN_SCAN_LIMIT }),
  ]);
  const names = new Map(businesses.map((doc) => [doc.id, doc.data.name]));
  const sorted = requests.sort(
    (a, b) =>
      ORDER.indexOf(a.data.status) - ORDER.indexOf(b.data.status) ||
      b.data.createdAt.getTime() - a.data.createdAt.getTime(),
  );

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Support"
        intro={<p>Partner questions. Reply by email to the requester; mark the status here.</p>}
      />
      {sorted.length === 0 ? (
        <EmptyState>No questions yet.</EmptyState>
      ) : (
        <ul className="grid gap-4">
          {sorted.map((doc) => (
            <li key={doc.id} className="portal-card grid gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill tone={doc.data.status === "open" ? "ink" : "plain"}>
                  {labelFor(SUPPORT_STATUSES, doc.data.status)}
                </StatusPill>
                <span className="text-[20px] leading-7 font-bold">{doc.data.subject}</span>
              </div>
              <p className="text-[14px] leading-5">
                <Link href={`/admin/retailers/businesses/${doc.data.businessId}`}>
                  {names.get(doc.data.businessId) ?? "Unknown business"}
                </Link>{" "}
                ·{" "}
                <a href={`mailto:${doc.data.requesterEmail}?subject=${encodeURIComponent(`Re: ${doc.data.subject}`)}`}>
                  {doc.data.requesterEmail}
                </a>{" "}
                · {formatDateTimeShort(doc.data.createdAt)}
              </p>
              <p className="whitespace-pre-line">{doc.data.body}</p>
              <SupportStatusForm id={doc.id} status={doc.data.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
