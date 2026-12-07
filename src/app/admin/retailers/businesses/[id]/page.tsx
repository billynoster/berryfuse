import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/retailers/action-button";
import { BusinessStatusForm, InvitationForm, NoteForm } from "@/components/retailers/admin-forms";
import { PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { productName } from "@/lib/catalog";
import { invitationState } from "@/lib/retail/auth";
import { BUSINESS_TYPES, labelFor, OPENING_QUANTITIES, SAMPLE_STATUSES } from "@/lib/retail/constants";
import { formatDate, formatDateTimeShort } from "@/lib/retail/format";
import { partnerLocations, partnerSamples } from "@/lib/retail/queries";
import { requireAdmin } from "@/lib/retail/server-deps";
import {
  COLLECTIONS,
  type InternalNote,
  type RetailBusiness,
  type RetailInvitation,
  type RetailMembership,
} from "@/lib/retail/types";

export default async function BusinessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { deps } = await requireAdmin();
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) notFound();
  const business = await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, id);
  if (!business) notFound();
  const [memberships, invitations, locations, samples, notes] = await Promise.all([
    deps.db.query<RetailMembership>(COLLECTIONS.memberships, { where: [["businessId", "==", id]], limit: 100 }),
    deps.db.query<RetailInvitation>(COLLECTIONS.invitations, { where: [["businessId", "==", id]], limit: 100 }),
    partnerLocations(deps, id),
    partnerSamples(deps, id),
    deps.db.query<InternalNote>(COLLECTIONS.notes, {
      where: [
        ["subjectType", "==", "business"],
        ["subjectId", "==", id],
      ],
      limit: 100,
    }),
  ]);
  const now = deps.now();
  const sortedInvitations = invitations.sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime());

  return (
    <div className="grid gap-8">
      <Link href="/admin/retailers/businesses" className="inline-flex min-h-11 w-fit items-center font-bold underline">
        ← All businesses
      </Link>
      <PageTitle
        title={business.name}
        intro={
          <p>
            {business.type === "other" ? business.typeOther : labelFor(BUSINESS_TYPES, business.type)} · {business.city}
            , {business.state} {business.zip}
          </p>
        }
      />

      <div className="grid gap-8 xl:grid-cols-2">
        <section aria-labelledby="biz-status" className="portal-card">
          <h2 id="biz-status" className="text-[28px]">
            Status
          </h2>
          <div className="mt-4">
            <BusinessStatusForm id={id} status={business.status} stockistStatus={business.stockistStatus} />
          </div>
        </section>

        <section aria-labelledby="biz-profile" className="portal-card text-[16px] leading-[22px]">
          <h2 id="biz-profile" className="text-[28px]">
            Profile
          </h2>
          <p className="mt-4">
            <strong>Contact:</strong> {business.contact.firstName} {business.contact.lastName} ·{" "}
            {business.contact.email}
            {business.contact.phone ? ` · ${business.contact.phone}` : ""}
          </p>
          <p className="mt-2">
            <strong>May contact by:</strong>{" "}
            {[business.contactByEmail ? "email" : null, business.contactByPhone ? "phone" : null]
              .filter(Boolean)
              .join(", ") || "—"}
          </p>
          <p className="mt-2">
            <strong>Flavors:</strong> {business.flavorIds.map((flavor) => productName(flavor)).join(", ") || "—"}
          </p>
          <p className="mt-2">
            <strong>Opening quantity:</strong> {labelFor(OPENING_QUANTITIES, business.openingQuantity)} (nonbinding)
          </p>
          <p className="mt-2">
            <strong>Setup:</strong>{" "}
            {business.onboardingStep === "done"
              ? `Complete ${formatDate(business.onboardingCompletedAt)}`
              : `At ${business.onboardingStep}`}
          </p>
          <p className="mt-2">
            <strong>Source inquiries:</strong>{" "}
            {business.sourceInquiryIds.map((inquiryId, index) => (
              <span key={inquiryId}>
                {index ? ", " : ""}
                <Link href={`/admin/retailers/inquiries/${inquiryId}`}>{inquiryId}</Link>
              </span>
            ))}
          </p>
        </section>

        <section aria-labelledby="biz-members" className="portal-card">
          <h2 id="biz-members" className="text-[28px]">
            Portal users
          </h2>
          {memberships.length === 0 ? <p className="mt-4">Nobody has accepted an invitation yet.</p> : null}
          <ul className="mt-4 grid gap-3">
            {memberships.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center gap-3">
                <span className="font-bold break-all">{doc.data.email}</span>
                <StatusPill tone={doc.data.status === "active" ? "plain" : "warn"}>{doc.data.status}</StatusPill>
                <span className="text-[14px]">Joined {formatDate(doc.data.acceptedAt)}</span>
                {doc.data.status === "active" ? (
                  <ActionButton
                    url="/api/admin/retailers/membership.suspend"
                    payload={{ id: doc.id }}
                    label="Suspend"
                    variant="link"
                    confirm={`Suspend ${doc.data.email}? They lose portal access right away.`}
                  />
                ) : (
                  <ActionButton
                    url="/api/admin/retailers/membership.reactivate"
                    payload={{ id: doc.id }}
                    label="Reactivate"
                    variant="link"
                  />
                )}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="biz-invites" className="portal-card">
          <h2 id="biz-invites" className="text-[28px]">
            Invitations
          </h2>
          <ul className="mt-4 grid gap-3">
            {sortedInvitations.map((doc) => {
              const state = invitationState(doc.data, now);
              return (
                <li key={doc.id} className="flex flex-wrap items-center gap-3 text-[16px]">
                  <span className="font-bold break-all">{doc.data.emailNormalized}</span>
                  <StatusPill tone={state === "pending" ? "ink" : "plain"}>{state}</StatusPill>
                  <span className="text-[14px]">
                    Sent {formatDateTimeShort(doc.data.createdAt)} · expires {formatDateTimeShort(doc.data.expiresAt)}
                  </span>
                  {state === "pending" ? (
                    <ActionButton
                      url="/api/admin/retailers/invitation.revoke"
                      payload={{ id: doc.id }}
                      label="Revoke"
                      variant="link"
                      confirm="Revoke this invitation? The link stops working."
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
          <h3 className="mt-6 text-[20px] font-bold">Send or resend</h3>
          <div className="mt-3">
            <InvitationForm businessId={id} email={business.contact.email} firstName={business.contact.firstName} />
          </div>
        </section>

        <section aria-labelledby="biz-locations" className="portal-card">
          <h2 id="biz-locations" className="text-[28px]">
            Locations
          </h2>
          {locations.length === 0 ? <p className="mt-4">No locations yet.</p> : null}
          <ul className="mt-4 grid gap-2 text-[16px] leading-[22px]">
            {locations.map((doc) => (
              <li key={doc.id}>
                <strong>{doc.data.name}</strong>
                {doc.data.archived ? " (archived)" : ""} — {doc.data.street}, {doc.data.city}, {doc.data.state}{" "}
                {doc.data.zip}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="biz-samples" className="portal-card">
          <h2 id="biz-samples" className="text-[28px]">
            Sample requests
          </h2>
          {samples.length === 0 ? <p className="mt-4">None yet.</p> : null}
          <ul className="mt-4 grid gap-2 text-[16px] leading-[22px]">
            {samples.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center gap-2">
                <StatusPill>{labelFor(SAMPLE_STATUSES, doc.data.status)}</StatusPill>
                {doc.data.delivery.name} · {formatDate(doc.data.createdAt)}
              </li>
            ))}
          </ul>
          <Link
            href={`/admin/retailers/samples?business=${id}`}
            className="mt-4 inline-flex min-h-11 items-center font-bold underline"
          >
            Manage samples
          </Link>
        </section>

        <section aria-labelledby="biz-notes" className="portal-card xl:col-span-2">
          <h2 id="biz-notes" className="text-[28px]">
            Notes
          </h2>
          <ul className="mt-4 grid gap-3">
            {notes
              .sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime())
              .map((note) => (
                <li key={note.id} className="border-b border-ink/25 pb-3">
                  <p className="text-[14px] leading-5 font-bold">
                    {note.data.authorEmail} · {formatDateTimeShort(note.data.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-line">{note.data.body}</p>
                </li>
              ))}
          </ul>
          <div className="mt-4">
            <NoteForm subjectType="business" subjectId={id} />
          </div>
        </section>
      </div>
    </div>
  );
}
