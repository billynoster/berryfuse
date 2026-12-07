import Link from "next/link";
import { PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { products } from "@/lib/catalog";
import { BUSINESS_TYPES, labelFor, LEAD_STAGES, SAMPLE_INTEREST, US_STATES } from "@/lib/retail/constants";
import { formatDate } from "@/lib/retail/format";
import {
  ADMIN_SCAN_LIMIT,
  filterInquiries,
  loadInquiries,
  PAGE_SIZE,
  parseInquiryFilters,
  type InquiryFilters,
} from "@/lib/retail/queries";
import { requireAdmin } from "@/lib/retail/server-deps";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function queryString(filters: InquiryFilters, page?: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key === "page" || !value || (key === "sort" && value === "newest")) continue;
    params.set(key, String(value));
  }
  if (page && page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `?${text}` : "";
}

function Select({
  name,
  label,
  value,
  options,
  any = "Any",
}: {
  name: string;
  label: string;
  value: string;
  options: readonly { id: string; label: string }[];
  any?: string;
}) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className="block text-[14px] leading-5 font-bold">
        {label}
      </label>
      <select id={`f-${name}`} name={name} defaultValue={value} className="bf-input mt-1">
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default async function InquiriesPage({ searchParams }: { searchParams: SearchParams }) {
  const { deps } = await requireAdmin();
  const filters = parseInquiryFilters(await searchParams);
  const all = await loadInquiries(deps);
  const matched = filterInquiries(all, filters);
  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const rows = matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pendingDuplicates = all.filter((doc) => doc.data.duplicateReview === "pending").length;

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Inquiries"
        intro={
          <p>
            {matched.length} of {all.length} inquiries match.
            {all.length >= ADMIN_SCAN_LIMIT ? ` Showing the newest ${ADMIN_SCAN_LIMIT}.` : ""}
          </p>
        }
      >
        <a href={`/api/admin/retailers/export${queryString(filters)}`} className="btn-line">
          Export CSV
        </a>
      </PageTitle>

      {pendingDuplicates ? (
        <p className="bf-notice font-medium">
          {pendingDuplicates} {pendingDuplicates === 1 ? "inquiry needs" : "inquiries need"} duplicate review.{" "}
          <Link href="/admin/retailers?duplicates=pending">Review them</Link>.
        </p>
      ) : null}

      <form method="get" className="portal-card grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Filter inquiries">
        <div className="sm:col-span-2">
          <label htmlFor="f-q" className="block text-[14px] leading-5 font-bold">
            Search
          </label>
          <input
            id="f-q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder="Business, name, email, city or ZIP"
            className="bf-input mt-1"
          />
        </div>
        <Select name="stage" label="Stage" value={filters.stage} options={LEAD_STAGES} />
        <Select name="state" label="State" value={filters.state} options={US_STATES} />
        <Select name="type" label="Business type" value={filters.type} options={BUSINESS_TYPES} />
        <Select
          name="flavor"
          label="Flavor"
          value={filters.flavor}
          options={products.map((product) => ({ id: product.slug, label: product.name }))}
        />
        <Select
          name="samples"
          label="Sample interest"
          value={filters.samples}
          options={[...SAMPLE_INTEREST, { id: "unknown", label: "Not answered" }]}
        />
        <Select
          name="duplicates"
          label="Duplicates"
          value={filters.duplicates}
          options={[{ id: "pending", label: "Needs review" }]}
          any="All"
        />
        <div>
          <label htmlFor="f-from" className="block text-[14px] leading-5 font-bold">
            From
          </label>
          <input id="f-from" name="from" type="date" defaultValue={filters.from} className="bf-input mt-1" />
        </div>
        <div>
          <label htmlFor="f-to" className="block text-[14px] leading-5 font-bold">
            To
          </label>
          <input id="f-to" name="to" type="date" defaultValue={filters.to} className="bf-input mt-1" />
        </div>
        <Select
          name="sort"
          label="Sort"
          value={filters.sort === "newest" ? "" : filters.sort}
          any="Newest first"
          options={[
            { id: "oldest", label: "Oldest first" },
            { id: "business", label: "Business name" },
            { id: "stage", label: "Stage" },
          ]}
        />
        <div className="flex items-end gap-4">
          <button type="submit" className="btn-ink">
            Apply
          </button>
          <Link href="/admin/retailers" className="inline-flex min-h-11 items-center font-bold underline">
            Reset
          </Link>
        </div>
      </form>

      {rows.length === 0 ? (
        <p className="portal-card">No inquiries match these filters.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="portal-table min-w-[860px]">
            <caption className="sr-only">
              Retail inquiries, page {page} of {pages}
            </caption>
            <thead>
              <tr>
                <th scope="col">Submitted</th>
                <th scope="col">Business</th>
                <th scope="col">Contact</th>
                <th scope="col">Location</th>
                <th scope="col">Type</th>
                <th scope="col">Flavors</th>
                <th scope="col">Stage</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((doc) => {
                const inquiry = doc.data;
                return (
                  <tr key={doc.id}>
                    <td className="whitespace-nowrap">{formatDate(inquiry.createdAt)}</td>
                    <td>
                      <Link href={`/admin/retailers/inquiries/${doc.id}`} className="font-bold">
                        {inquiry.businessName}
                      </Link>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {inquiry.duplicateReview === "pending" ? (
                          <StatusPill tone="warn">Possible duplicate</StatusPill>
                        ) : null}
                        {inquiry.suspectedSpam ? <StatusPill tone="warn">Suspected spam</StatusPill> : null}
                        {inquiry.marketingConsent.granted ? <StatusPill>Launch updates</StatusPill> : null}
                      </span>
                    </td>
                    <td>
                      {inquiry.firstName} {inquiry.lastName}
                      <br />
                      <span className="text-[14px] break-all">{inquiry.email}</span>
                    </td>
                    <td>
                      {inquiry.city}, {inquiry.state} {inquiry.zip}
                    </td>
                    <td>
                      {inquiry.businessType === "other"
                        ? `Other: ${inquiry.businessTypeOther ?? ""}`
                        : labelFor(BUSINESS_TYPES, inquiry.businessType)}
                    </td>
                    <td>{inquiry.flavorIds.length}</td>
                    <td>
                      <StatusPill tone={inquiry.stage === "approved" ? "ink" : "plain"}>
                        {labelFor(LEAD_STAGES, inquiry.stage)}
                      </StatusPill>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <nav aria-label="Pagination" className="flex flex-wrap items-center gap-4">
          {page > 1 ? (
            <Link href={`/admin/retailers${queryString(filters, page - 1)}`} className="btn-line">
              Previous
            </Link>
          ) : null}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={`/admin/retailers${queryString(filters, page + 1)}`} className="btn-line">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
