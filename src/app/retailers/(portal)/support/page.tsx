import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { SupportForm } from "@/components/retailers/support-form";
import { labelFor, SUPPORT_STATUSES } from "@/lib/retail/constants";
import { formatDate } from "@/lib/retail/format";
import { partnerSupport } from "@/lib/retail/queries";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function SupportPage() {
  const { deps, ctx } = await requirePartner("/retailers/support");
  const requests = await partnerSupport(deps, ctx.businessId);

  return (
    <div className="grid gap-10">
      <PageTitle
        title="Support"
        intro={<p>Ask about launch timing, samples, materials or anything else. We&apos;ll reply by email.</p>}
      />
      <section aria-labelledby="support-new" className="portal-card">
        <h2 id="support-new" className="mb-6 text-[32px]">
          Ask a question
        </h2>
        <SupportForm />
      </section>
      <section aria-labelledby="support-list">
        <h2 id="support-list" className="text-[32px]">
          Your questions
        </h2>
        {requests.length === 0 ? (
          <div className="mt-4">
            <EmptyState>No questions yet.</EmptyState>
          </div>
        ) : (
          <ul className="mt-4 grid gap-4">
            {requests.map((doc) => (
              <li key={doc.id} className="portal-card">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusPill tone={doc.data.status === "closed" ? "plain" : "ink"}>
                    {labelFor(SUPPORT_STATUSES, doc.data.status)}
                  </StatusPill>
                  <span className="text-[14px]">{formatDate(doc.data.createdAt)}</span>
                </div>
                <p className="mt-2 text-[20px] leading-7 font-bold">{doc.data.subject}</p>
                <p className="mt-1 text-[16px] leading-[22px] whitespace-pre-line">{doc.data.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
