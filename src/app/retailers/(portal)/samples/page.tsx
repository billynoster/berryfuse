import Link from "next/link";
import { ActionButton } from "@/components/retailers/action-button";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { SampleRequestForm } from "@/components/retailers/sample-request-form";
import { productName } from "@/lib/catalog";
import { labelFor, PARTNER_CANCELLABLE, SAMPLE_STATUSES } from "@/lib/retail/constants";
import { formatDate } from "@/lib/retail/format";
import { partnerLocations, partnerSamples } from "@/lib/retail/queries";
import { requirePartner } from "@/lib/retail/server-deps";

const BLOCKING = ["requested", "reviewing", "waitlisted", "approved"];

export default async function SamplesPage() {
  const { deps, ctx } = await requirePartner("/retailers/samples");
  const [samples, locations] = await Promise.all([
    partnerSamples(deps, ctx.businessId),
    partnerLocations(deps, ctx.businessId),
  ]);
  const active = locations.filter((doc) => !doc.data.archived);
  const options = active.map((doc) => ({
    id: doc.id,
    label: doc.data.name,
    address: `${doc.data.street}${doc.data.street2 ? `, ${doc.data.street2}` : ""}, ${doc.data.city}, ${doc.data.state} ${doc.data.zip}`,
    blocked: samples.some((sample) => sample.data.locationId === doc.id && BLOCKING.includes(sample.data.status)),
  }));
  const { contact } = ctx.business;

  return (
    <div className="grid gap-10">
      <PageTitle
        title="Samples"
        intro={
          <p>
            When our first batches are ready, we&apos;ll share samples with partners as supply allows. Ask here and
            track each request. One open request per location at a time.
          </p>
        }
      />

      <section aria-labelledby="sample-list">
        <h2 id="sample-list" className="text-[32px]">
          Your requests
        </h2>
        {samples.length === 0 ? (
          <div className="mt-4">
            <EmptyState>No sample requests yet.</EmptyState>
          </div>
        ) : (
          <ul className="mt-4 grid gap-4">
            {samples.map((doc) => {
              const sample = doc.data;
              const cancellable = (PARTNER_CANCELLABLE as readonly string[]).includes(sample.status);
              return (
                <li key={doc.id} className="portal-card grid gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusPill
                      tone={
                        sample.status === "approved" || sample.status === "shipped" || sample.status === "delivered"
                          ? "ink"
                          : "plain"
                      }
                    >
                      {labelFor(SAMPLE_STATUSES, sample.status)}
                    </StatusPill>
                    <span className="text-[20px] leading-7 font-bold">{sample.delivery.name}</span>
                    <span className="text-[14px]">Requested {formatDate(sample.createdAt)}</span>
                  </div>
                  <p className="text-[16px] leading-[22px]">
                    {sample.flavorIds.map((id) => productName(id)).join(", ")}
                  </p>
                  {sample.status === "shipped" ? (
                    <p className="text-[16px] leading-[22px]">
                      {sample.handoff === "local" ? "On its way by local hand-off." : "Shipped."}
                      {sample.tracking?.number
                        ? ` Tracking: ${sample.tracking.carrier ? `${sample.tracking.carrier} ` : ""}${sample.tracking.number}.`
                        : ""}
                      {sample.tracking?.url ? (
                        <>
                          {" "}
                          <a href={sample.tracking.url} rel="noopener noreferrer" target="_blank" className="font-bold">
                            Track package
                          </a>
                        </>
                      ) : null}
                    </p>
                  ) : null}
                  <details>
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">History</summary>
                    <ol className="mt-2 grid gap-1 text-[16px] leading-[22px]">
                      {sample.history.map((entry, index) => (
                        <li key={index}>
                          {formatDate(entry.at)}: {labelFor(SAMPLE_STATUSES, entry.status)}
                          {entry.by === "partner" ? " (you)" : ""}
                        </li>
                      ))}
                    </ol>
                  </details>
                  {cancellable ? (
                    <ActionButton
                      url="/api/retailers/portal/samples.cancel"
                      payload={{ id: doc.id }}
                      label="Cancel request"
                      variant="link"
                      confirm="Cancel this sample request?"
                      successMessage="Request cancelled."
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="sample-new" className="portal-card">
        <h2 id="sample-new" className="mb-6 text-[32px]">
          Request samples
        </h2>
        {options.length === 0 ? (
          <p>
            Add a location first so we know where samples would go.{" "}
            <Link href="/retailers/locations">Add a location</Link>.
          </p>
        ) : options.every((option) => option.blocked) ? (
          <p>
            Each of your locations has an open request. You can request again once it&apos;s delivered, declined or
            cancelled.
          </p>
        ) : (
          <SampleRequestForm
            locations={options}
            defaultFlavors={ctx.business.flavorIds}
            defaultRecipient={{
              name: `${contact.firstName} ${contact.lastName}`,
              email: contact.email,
              phone: contact.phone ?? "",
            }}
          />
        )}
      </section>
    </div>
  );
}
