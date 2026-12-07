import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/retailers/action-button";
import { ApproveForm, InquiryStageForm, LinkBusinessForm, NoteForm } from "@/components/retailers/admin-forms";
import { PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { productName } from "@/lib/catalog";
import {
  BUSINESS_TYPES,
  labelFor,
  LEAD_STAGES,
  LOCATION_COUNTS,
  OPENING_QUANTITIES,
  REFERRALS,
  SAMPLE_INTEREST,
  US_STATES,
} from "@/lib/retail/constants";
import { formatDateTimeShort } from "@/lib/retail/format";
import { requireAdmin } from "@/lib/retail/server-deps";
import {
  COLLECTIONS,
  type AuditEvent,
  type InternalNote,
  type RetailBusiness,
  type RetailInquiry,
} from "@/lib/retail/types";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-ink/25 py-2 sm:grid-cols-[200px_minmax(0,1fr)]">
      <dt className="font-bold">{label}</dt>
      <dd className="break-words">{children ?? "—"}</dd>
    </div>
  );
}

export default async function InquiryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { deps } = await requireAdmin();
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) notFound();
  const inquiry = await deps.db.get<RetailInquiry>(COLLECTIONS.inquiries, id);
  if (!inquiry) notFound();

  const [notes, audit, businesses, sameEmail] = await Promise.all([
    deps.db.query<InternalNote>(COLLECTIONS.notes, {
      where: [
        ["subjectType", "==", "inquiry"],
        ["subjectId", "==", id],
      ],
      limit: 100,
    }),
    deps.db.query<AuditEvent>(COLLECTIONS.audit, { where: [["subjectId", "==", id]], limit: 100 }),
    deps.db.query<RetailBusiness>(COLLECTIONS.businesses, { limit: 2000 }),
    deps.db.query<RetailInquiry>(COLLECTIONS.inquiries, {
      where: [["emailNormalized", "==", inquiry.emailNormalized]],
      limit: 50,
    }),
  ]);
  const duplicates = await Promise.all(
    inquiry.possibleDuplicateOf.map(async (dupId) => ({
      id: dupId,
      data: await deps.db.get<RetailInquiry>(COLLECTIONS.inquiries, dupId),
    })),
  );
  const nameKey = inquiry.businessName.trim().toLowerCase();
  const candidates = businesses
    .filter(
      (doc) =>
        doc.data.contact.email === inquiry.emailNormalized ||
        doc.data.name.trim().toLowerCase() === nameKey ||
        doc.data.sourceInquiryIds.some((source) => sameEmail.some((other) => other.id === source)),
    )
    .map((doc) => ({ id: doc.id, label: `${doc.data.name} — ${doc.data.city}, ${doc.data.state}` }));
  const linked = inquiry.businessId ? businesses.find((doc) => doc.id === inquiry.businessId) : undefined;
  const sortedNotes = notes.sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime());
  const sortedAudit = audit.sort((a, b) => b.data.at.getTime() - a.data.at.getTime());

  return (
    <div className="grid gap-8">
      <Link href="/admin/retailers" className="inline-flex min-h-11 w-fit items-center font-bold underline">
        ← All inquiries
      </Link>
      <PageTitle title={inquiry.businessName} intro={<p>Submitted {formatDateTimeShort(inquiry.createdAt)}</p>}>
        <div className="flex flex-wrap gap-2">
          <StatusPill tone={inquiry.stage === "approved" ? "ink" : "plain"}>
            {labelFor(LEAD_STAGES, inquiry.stage)}
          </StatusPill>
          {inquiry.suspectedSpam ? <StatusPill tone="warn">Suspected spam — no emails sent</StatusPill> : null}
        </div>
      </PageTitle>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-8">
          <section aria-labelledby="inq-details" className="portal-card">
            <h2 id="inq-details" className="text-[28px]">
              Inquiry
            </h2>
            <dl className="mt-4 text-[16px] leading-[22px]">
              <Row label="Contact">
                {inquiry.firstName} {inquiry.lastName}
                {inquiry.title ? `, ${inquiry.title}` : ""}
              </Row>
              <Row label="Email">
                <a href={`mailto:${inquiry.email}`}>{inquiry.email}</a>
              </Row>
              <Row label="Phone">{inquiry.phone}</Row>
              <Row label="Business type">
                {inquiry.businessType === "other"
                  ? `Other: ${inquiry.businessTypeOther ?? ""}`
                  : labelFor(BUSINESS_TYPES, inquiry.businessType)}
              </Row>
              <Row label="Website">
                {inquiry.website ? (
                  <a href={inquiry.website} rel="noopener noreferrer nofollow" target="_blank">
                    {inquiry.website}
                  </a>
                ) : null}
              </Row>
              <Row label="Address">
                {inquiry.street ? `${inquiry.street}, ` : ""}
                {inquiry.city}, {labelFor(US_STATES, inquiry.state)} {inquiry.zip}
              </Row>
              <Row label="Locations">{labelFor(LOCATION_COUNTS, inquiry.locationCount)}</Row>
              <Row label="Flavors">
                {inquiry.flavorIds.length ? inquiry.flavorIds.map((flavor) => productName(flavor)).join(", ") : null}
              </Row>
              <Row label="Opening quantity (nonbinding)">{labelFor(OPENING_QUANTITIES, inquiry.openingQuantity)}</Row>
              <Row label="Samples">{labelFor(SAMPLE_INTEREST, inquiry.sampleInterest)}</Row>
              <Row label="Heard about us">{labelFor(REFERRALS, inquiry.referral)}</Row>
              <Row label="Notes">
                {inquiry.notes ? <span className="whitespace-pre-line">{inquiry.notes}</span> : null}
              </Row>
              <Row label="Contact consent">
                {inquiry.contactConsent.granted
                  ? `Shown ${formatDateTimeShort(inquiry.contactConsent.at)} (${inquiry.contactConsent.copyVersion})`
                  : "No"}
              </Row>
              <Row label="Launch updates">
                {inquiry.marketingConsent.granted
                  ? `Opted in ${formatDateTimeShort(inquiry.marketingConsent.at)} (${inquiry.marketingConsent.copyVersion})`
                  : "Not opted in"}
              </Row>
              <Row label="Last contacted">{formatDateTimeShort(inquiry.lastContactedAt)}</Row>
              <Row label="Next action">{inquiry.nextAction}</Row>
              <Row label="Business">
                {linked ? <Link href={`/admin/retailers/businesses/${linked.id}`}>{linked.data.name}</Link> : null}
              </Row>
            </dl>
          </section>

          {inquiry.possibleDuplicateOf.length ? (
            <section aria-labelledby="inq-dupes" className="portal-card">
              <h2 id="inq-dupes" className="text-[28px]">
                Possible duplicates
              </h2>
              <ul className="mt-4 grid gap-2">
                {duplicates.map((dup) => (
                  <li key={dup.id}>
                    <Link href={`/admin/retailers/inquiries/${dup.id}`}>
                      {dup.data ? `${dup.data.businessName} — ${formatDateTimeShort(dup.data.createdAt)}` : dup.id}
                    </Link>
                  </li>
                ))}
              </ul>
              {inquiry.duplicateReview === "pending" ? (
                <div className="mt-4">
                  <ActionButton
                    url="/api/admin/retailers/inquiry.duplicate-reviewed"
                    payload={{ id }}
                    label="Mark reviewed — not a duplicate"
                    successMessage="Marked reviewed."
                  />
                </div>
              ) : (
                <p className="mt-4 text-[14px]">Reviewed.</p>
              )}
            </section>
          ) : null}

          <section aria-labelledby="inq-notes" className="portal-card">
            <h2 id="inq-notes" className="text-[28px]">
              Notes
            </h2>
            <ul className="mt-4 grid gap-3">
              {sortedNotes.map((note) => (
                <li key={note.id} className="border-b border-ink/25 pb-3">
                  <p className="text-[14px] leading-5 font-bold">
                    {note.data.authorEmail} · {formatDateTimeShort(note.data.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-line">{note.data.body}</p>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <NoteForm subjectType="inquiry" subjectId={id} />
            </div>
          </section>
        </div>

        <div className="grid content-start gap-8">
          <section aria-labelledby="inq-stage" className="portal-card">
            <h2 id="inq-stage" className="text-[28px]">
              Follow-up
            </h2>
            <div className="mt-4">
              <InquiryStageForm id={id} stage={inquiry.stage} nextAction={inquiry.nextAction} />
            </div>
          </section>

          <section aria-labelledby="inq-approve" className="portal-card">
            <h2 id="inq-approve" className="text-[28px]">
              {inquiry.stage === "approved" ? "Approved" : "Approve"}
            </h2>
            <div className="mt-4">
              {inquiry.stage === "approved" && linked ? (
                <p>
                  Approved and linked to{" "}
                  <Link href={`/admin/retailers/businesses/${linked.id}`}>{linked.data.name}</Link>. Send or resend
                  invitations from the business page.
                </p>
              ) : (
                <ApproveForm
                  id={id}
                  email={inquiry.emailNormalized}
                  firstName={inquiry.firstName}
                  linkedBusinessId={inquiry.businessId}
                  candidates={candidates}
                />
              )}
            </div>
          </section>

          {!inquiry.businessId && candidates.length ? (
            <section aria-labelledby="inq-link" className="portal-card">
              <h2 id="inq-link" className="text-[28px]">
                Link without approving
              </h2>
              <div className="mt-4">
                <LinkBusinessForm id={id} candidates={candidates} />
              </div>
            </section>
          ) : null}

          <section aria-labelledby="inq-audit" className="portal-card">
            <h2 id="inq-audit" className="text-[28px]">
              History
            </h2>
            <ol className="mt-4 grid gap-1 text-[14px] leading-5">
              {sortedAudit.length === 0 ? <li>No changes yet.</li> : null}
              {sortedAudit.map((event) => (
                <li key={event.id}>
                  {formatDateTimeShort(event.data.at)} · {event.data.action} · {event.data.actorType}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
