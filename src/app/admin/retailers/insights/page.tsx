import Link from "next/link";
import { PageTitle } from "@/components/retailers/portal-shell";
import { computeMetrics, type BucketCount } from "@/lib/retail/queries";
import { requireAdmin } from "@/lib/retail/server-deps";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function dateParam(value: string | string[] | undefined): string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

function Bars({ items, total, label }: { items: BucketCount[]; total: number; label: string }) {
  return (
    <ul className="mt-4 grid gap-2" aria-label={label}>
      {items.map((item) => {
        const share = total ? Math.round((item.count / total) * 100) : 0;
        return (
          <li
            key={item.id}
            className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3 text-[16px] leading-[22px]"
          >
            <span>{item.label}</span>
            <span className="h-3 bg-ink/10" aria-hidden="true">
              <span className="block h-3 bg-ink" style={{ width: `${share}%` }} />
            </span>
            <span className="tabular-nums">
              {item.count}
              {total ? <span className="text-[14px]"> ({share}%)</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="portal-card">
      <p className="text-[14px] leading-5 font-bold tracking-[0.08em] uppercase">{label}</p>
      <p className="mt-2 text-[40px] leading-none font-bold tabular-nums">{value}</p>
      {note ? <p className="mt-2 text-[14px] leading-5">{note}</p> : null}
    </div>
  );
}

export default async function InsightsPage({ searchParams }: { searchParams: SearchParams }) {
  const { deps } = await requireAdmin();
  const params = await searchParams;
  const from = dateParam(params.from);
  const to = dateParam(params.to);
  const metrics = await computeMetrics(deps, from, to);
  const conversion = metrics.invitedBusinesses
    ? Math.round((metrics.activatedBusinesses / metrics.invitedBusinesses) * 100)
    : 0;

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Insights"
        intro={
          <p>
            Interest is nonbinding. Each business or person counts once, using their latest answers. Opening quantities
            are shown as ranges and are never added up.
          </p>
        }
      />
      <form method="get" className="portal-card flex flex-wrap items-end gap-4" aria-label="Date range">
        <div>
          <label htmlFor="i-from" className="block text-[14px] leading-5 font-bold">
            From
          </label>
          <input id="i-from" name="from" type="date" defaultValue={from} className="bf-input mt-1" />
        </div>
        <div>
          <label htmlFor="i-to" className="block text-[14px] leading-5 font-bold">
            To
          </label>
          <input id="i-to" name="to" type="date" defaultValue={to} className="bf-input mt-1" />
        </div>
        <button type="submit" className="btn-ink">
          Apply
        </button>
        <Link href="/admin/retailers/insights" className="inline-flex min-h-11 items-center font-bold underline">
          All time
        </Link>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Unique inquirers"
          value={metrics.uniqueInquirers}
          note={`${metrics.submissions} submissions, ${metrics.repeatSubmissions} repeats, ${metrics.suspectedSpam} suspected spam`}
        />
        <Stat label="Qualified or approved" value={metrics.qualifiedOrApproved} />
        <Stat
          label="Invited businesses"
          value={metrics.invitedBusinesses}
          note={`${metrics.businesses} approved businesses`}
        />
        <Stat
          label="Activated"
          value={metrics.activatedBusinesses}
          note={metrics.invitedBusinesses ? `${conversion}% of invited` : undefined}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="ins-flavors" className="portal-card">
          <h2 id="ins-flavors" className="text-[28px]">
            Flavor interest
          </h2>
          <p className="mt-2 text-[14px] leading-5">
            Share of {metrics.flavorDenominator} unique businesses or people who picked each flavor.
          </p>
          <Bars items={metrics.flavorInterest} total={metrics.flavorDenominator} label="Flavor interest" />
        </section>
        <section aria-labelledby="ins-quantity" className="portal-card">
          <h2 id="ins-quantity" className="text-[28px]">
            Potential opening quantity
          </h2>
          <p className="mt-2 text-[14px] leading-5">Nonbinding ranges. {metrics.openingUnknown} didn&apos;t answer.</p>
          <Bars items={metrics.openingBuckets} total={metrics.uniqueInquirers} label="Opening quantity ranges" />
        </section>
        <section aria-labelledby="ins-samples" className="portal-card">
          <h2 id="ins-samples" className="text-[28px]">
            Samples
          </h2>
          <h3 className="mt-4 text-[18px] font-bold">Interest on inquiries</h3>
          <Bars items={metrics.sampleInterest} total={metrics.uniqueInquirers} label="Sample interest" />
          <h3 className="mt-6 text-[18px] font-bold">Requests by status</h3>
          <Bars
            items={metrics.sampleRequests}
            total={metrics.sampleRequests.reduce((sum, item) => sum + item.count, 0)}
            label="Sample requests by status"
          />
        </section>
        <section aria-labelledby="ins-geo" className="portal-card">
          <h2 id="ins-geo" className="text-[28px]">
            Geography
          </h2>
          {metrics.byState.length ? (
            <Bars items={metrics.byState} total={metrics.uniqueInquirers} label="Inquirers by state" />
          ) : (
            <p className="mt-4">No inquiries yet.</p>
          )}
          <h3 className="mt-6 text-[18px] font-bold">Pipeline</h3>
          <Bars items={metrics.byStage} total={metrics.uniqueInquirers} label="Inquirers by stage" />
        </section>
      </div>
    </div>
  );
}
