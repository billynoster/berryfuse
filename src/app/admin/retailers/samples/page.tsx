import Link from "next/link";
import { SampleTransitionForm } from "@/components/retailers/admin-forms";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { productName } from "@/lib/catalog";
import { labelFor, SAMPLE_STATUSES, SAMPLE_TRANSITIONS, type SampleStatus } from "@/lib/retail/constants";
import { formatDate } from "@/lib/retail/format";
import { ADMIN_SCAN_LIMIT } from "@/lib/retail/queries";
import { requireAdmin } from "@/lib/retail/server-deps";
import { COLLECTIONS, type RetailBusiness, type RetailSampleRequest } from "@/lib/retail/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const OPEN_FIRST: SampleStatus[] = [
  "requested",
  "reviewing",
  "waitlisted",
  "approved",
  "shipped",
  "delivered",
  "declined",
  "cancelled",
];

export default async function AdminSamplesPage({ searchParams }: { searchParams: SearchParams }) {
  const { deps } = await requireAdmin();
  const params = await searchParams;
  const status =
    typeof params.status === "string" && SAMPLE_STATUSES.some((item) => item.id === params.status) ? params.status : "";
  const businessFilter =
    typeof params.business === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(params.business) ? params.business : "";
  const [samples, businesses] = await Promise.all([
    deps.db.query<RetailSampleRequest>(
      COLLECTIONS.samples,
      businessFilter ? { where: [["businessId", "==", businessFilter]], limit: 500 } : { limit: ADMIN_SCAN_LIMIT },
    ),
    deps.db.query<RetailBusiness>(COLLECTIONS.businesses, { limit: ADMIN_SCAN_LIMIT }),
  ]);
  const names = new Map(businesses.map((doc) => [doc.id, doc.data.name]));
  const rows = samples
    .filter((doc) => !status || doc.data.status === status)
    .sort(
      (a, b) =>
        OPEN_FIRST.indexOf(a.data.status) - OPEN_FIRST.indexOf(b.data.status) ||
        a.data.createdAt.getTime() - b.data.createdAt.getTime(),
    );

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Sample requests"
        intro={<p>Partners get an email when a request is approved, waitlisted, shipped, delivered or declined.</p>}
      />
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        <Link
          href="/admin/retailers/samples"
          aria-current={status ? undefined : "page"}
          className={`status-pill min-h-11 no-underline ${status ? "" : "bg-ink text-ivory"}`}
        >
          All
        </Link>
        {SAMPLE_STATUSES.map((item) => (
          <Link
            key={item.id}
            href={`/admin/retailers/samples?status=${item.id}`}
            aria-current={status === item.id ? "page" : undefined}
            className={`status-pill min-h-11 no-underline ${status === item.id ? "bg-ink text-ivory" : ""}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState>No sample requests{status ? ` with status ${labelFor(SAMPLE_STATUSES, status)}` : ""}.</EmptyState>
      ) : (
        <ul className="grid gap-4">
          {rows.map((doc) => {
            const sample = doc.data;
            const allowed = SAMPLE_TRANSITIONS[sample.status].map((next) => ({
              id: next,
              label: labelFor(SAMPLE_STATUSES, next),
            }));
            return (
              <li key={doc.id} className="portal-card grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="text-[16px] leading-[22px]">
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusPill tone={sample.status === "requested" ? "ink" : "plain"}>
                      {labelFor(SAMPLE_STATUSES, sample.status)}
                    </StatusPill>
                    <Link
                      href={`/admin/retailers/businesses/${sample.businessId}`}
                      className="text-[20px] leading-7 font-bold"
                    >
                      {names.get(sample.businessId) ?? "Unknown business"}
                    </Link>
                  </div>
                  <p className="mt-2">
                    Requested {formatDate(sample.createdAt)} by {sample.requesterEmail}
                  </p>
                  <p className="mt-1">
                    <strong>Flavors:</strong> {sample.flavorIds.map((id) => productName(id)).join(", ")}
                  </p>
                  <p className="mt-1">
                    <strong>Deliver to:</strong> {sample.recipient.name}, {sample.delivery.name},{" "}
                    {sample.delivery.street}
                    {sample.delivery.street2 ? `, ${sample.delivery.street2}` : ""}, {sample.delivery.city},{" "}
                    {sample.delivery.state} {sample.delivery.zip}
                  </p>
                  <p className="mt-1">
                    <strong>Recipient:</strong> {sample.recipient.email}
                    {sample.recipient.phone ? ` · ${sample.recipient.phone}` : ""}
                  </p>
                  {sample.notes ? <p className="mt-1 whitespace-pre-line">Notes: {sample.notes}</p> : null}
                  <details className="mt-2">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">History</summary>
                    <ol className="grid gap-1">
                      {sample.history.map((entry, index) => (
                        <li key={index}>
                          {formatDate(entry.at)} · {labelFor(SAMPLE_STATUSES, entry.status)} · {entry.by}
                          {entry.note ? ` — ${entry.note}` : ""}
                        </li>
                      ))}
                    </ol>
                  </details>
                </div>
                <SampleTransitionForm id={doc.id} allowed={allowed} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
