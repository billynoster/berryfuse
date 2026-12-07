import Link from "next/link";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { SwirlMark } from "@/components/swirl";
import { getProduct } from "@/lib/catalog";
import { labelFor, OPENING_QUANTITIES, SAMPLE_STATUSES } from "@/lib/retail/constants";
import { formatDate } from "@/lib/retail/format";
import { isOpenSample } from "@/lib/retail/portal";
import { partnerLocations, partnerSamples, publishedAnnouncements, publishedResources } from "@/lib/retail/queries";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function DashboardPage() {
  const { deps, ctx } = await requirePartner("/retailers/dashboard");
  const [samples, announcements, resources, locations] = await Promise.all([
    partnerSamples(deps, ctx.businessId),
    publishedAnnouncements(deps),
    publishedResources(deps),
    partnerLocations(deps, ctx.businessId),
  ]);
  const openSamples = samples.filter((doc) => isOpenSample(doc.data));
  const latest = announcements[0];
  const { business } = ctx;
  const onboarding = business.onboardingStep !== "done";

  return (
    <div className="grid gap-8">
      <PageTitle
        title={`Hi, ${business.contact.firstName}.`}
        intro={
          <p>
            Thanks for helping shape the Berry Fuse launch. Berry Fuse hasn&apos;t launched yet, so nothing here places
            an order or reserves inventory.
          </p>
        }
      />

      {onboarding ? (
        <div className="bf-notice flex flex-wrap items-center justify-between gap-4">
          <p className="font-medium">Finish setting up your partner profile so we know who to contact and where.</p>
          <Link href="/retailers/onboarding" className="btn-ink">
            Continue setup
          </Link>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="dash-flavors" className="portal-card">
          <h2 id="dash-flavors" className="text-[28px]">
            Your flavor picks
          </h2>
          {business.flavorIds.length ? (
            <ul className="mt-4 grid gap-2">
              {business.flavorIds.map((id) => {
                const product = getProduct(id);
                if (!product) return null;
                return (
                  <li key={id} className="flex items-center gap-3 font-medium">
                    <SwirlMark first={product.firstHex} second={product.secondHex} className="h-6 w-6" />
                    {product.name}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4">You haven&apos;t picked flavors yet.</p>
          )}
          <p className="mt-4 text-[16px] leading-[22px]">
            Potential opening quantity:{" "}
            {business.openingQuantity
              ? `${labelFor(OPENING_QUANTITIES, business.openingQuantity)} (nonbinding)`
              : "not shared yet"}
          </p>
          <Link href="/retailers/products" className="mt-4 inline-flex min-h-11 items-center font-bold underline">
            Update preferences
          </Link>
        </section>

        <section aria-labelledby="dash-samples" className="portal-card">
          <h2 id="dash-samples" className="text-[28px]">
            Samples
          </h2>
          {openSamples.length ? (
            <ul className="mt-4 grid gap-3">
              {openSamples.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center gap-3">
                  <StatusPill tone={doc.data.status === "approved" || doc.data.status === "shipped" ? "ink" : "plain"}>
                    {labelFor(SAMPLE_STATUSES, doc.data.status)}
                  </StatusPill>
                  <span className="font-medium">{doc.data.delivery.name}</span>
                  <span className="text-[14px]">Requested {formatDate(doc.data.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4">
              {locations.some((doc) => !doc.data.archived)
                ? "No open sample requests. Samples depend on availability once our first batches are ready."
                : "Add a location first, then you can ask for samples when they're available."}
            </p>
          )}
          <Link href="/retailers/samples" className="mt-4 inline-flex min-h-11 items-center font-bold underline">
            {openSamples.length ? "Track samples" : "Request samples"}
          </Link>
        </section>

        <section aria-labelledby="dash-news" className="portal-card">
          <h2 id="dash-news" className="text-[28px]">
            Latest update
          </h2>
          {latest ? (
            <>
              <p className="mt-4 text-[14px] leading-5 font-bold">{formatDate(latest.data.publishedAt)}</p>
              <p className="mt-1 text-[20px] leading-7 font-bold">{latest.data.title}</p>
              <Link
                href={`/retailers/announcements/${latest.id}`}
                className="mt-4 inline-flex min-h-11 items-center font-bold underline"
              >
                Read update
              </Link>
            </>
          ) : (
            <p className="mt-4">No updates yet. We&apos;ll post news here as plans take shape.</p>
          )}
        </section>

        <section aria-labelledby="dash-resources" className="portal-card">
          <h2 id="dash-resources" className="text-[28px]">
            Resources
          </h2>
          <p className="mt-4">
            {resources.length
              ? `${resources.length} ${resources.length === 1 ? "file is" : "files are"} ready to download.`
              : "Product imagery and merchandising files will appear here."}
          </p>
          <Link href="/retailers/resources" className="mt-4 inline-flex min-h-11 items-center font-bold underline">
            Browse resources
          </Link>
        </section>
      </div>

      <EmptyState>
        Questions about launch timing, samples or anything else?{" "}
        <Link href="/retailers/support" className="font-bold">
          Ask us here
        </Link>
        .
      </EmptyState>
    </div>
  );
}
