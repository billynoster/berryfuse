import { ActionButton } from "@/components/retailers/action-button";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { emailReady, portalReadiness } from "@/lib/retail/config";
import { formatDateTimeShort } from "@/lib/retail/format";
import { JOB_ERROR_LABELS } from "@/lib/retail/notifications";
import { requireAdmin } from "@/lib/retail/server-deps";
import { COLLECTIONS, type NotificationJob } from "@/lib/retail/types";

const TEMPLATE_LABELS: Record<string, string> = {
  "inquiry-receipt": "Inquiry receipt",
  "founder-inquiry": "New inquiry (founder)",
  invitation: "Invitation",
  "sign-in": "Sign-in link",
  "founder-sample": "New sample request (founder)",
  "sample-receipt": "Sample receipt",
  "sample-status": "Sample status update",
  "founder-support": "New question (founder)",
  "support-receipt": "Question receipt",
};

const STATE_ORDER = ["failed", "pending", "sending", "sent"];

export default async function NotificationsPage() {
  const { deps } = await requireAdmin();
  const jobs = await deps.db.query<NotificationJob>(COLLECTIONS.jobs, {
    orderBy: { field: "createdAt", direction: "desc" },
    limit: 300,
  });
  const sorted = jobs.sort(
    (a, b) =>
      STATE_ORDER.indexOf(a.data.state) - STATE_ORDER.indexOf(b.data.state) ||
      b.data.createdAt.getTime() - a.data.createdAt.getTime(),
  );
  const readiness = portalReadiness(deps.config);
  const failed = jobs.filter((doc) => doc.data.state === "failed").length;
  const { config } = deps;

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Notifications"
        intro={
          <p>
            Every email the portal sends, with delivery state. Failed messages that held a one-time link must be
            re-issued, not replayed.
          </p>
        }
      >
        <ActionButton
          url="/api/admin/retailers/jobs.run"
          payload={{}}
          label="Send due messages now"
          successMessage="Done."
        />
      </PageTitle>

      <section aria-labelledby="config-heading" className="portal-card text-[16px] leading-[22px]">
        <h2 id="config-heading" className="text-[28px]">
          Configuration
        </h2>
        <ul className="mt-4 grid gap-2">
          <li>
            <strong>Email transport:</strong> {config.emailTransport}{" "}
            {emailReady(config) ? "(ready)" : "(not ready — messages are recorded as failed, nothing is sent)"}
            {config.emailTransport === "outbox" ? " — emulator outbox only, no real email leaves this machine." : ""}
          </li>
          <li>
            <strong>From:</strong> {config.emailFrom ?? "not set"} · <strong>Founder alerts to:</strong>{" "}
            {config.founderEmail ?? "not set"}
          </li>
          <li>
            <strong>Scheduled retries:</strong>{" "}
            {config.jobsSecret
              ? "secret set for /api/retailers/jobs/run"
              : "RETAIL_JOBS_SECRET not set — use the button above"}
          </li>
          <li>
            <strong>Resource storage:</strong> {config.resourcesBucket ?? "not configured"}
          </li>
          <li>
            <strong>Portal:</strong> {readiness.ready ? "open" : `closed — missing ${readiness.missing.join(", ")}`}
          </li>
        </ul>
      </section>

      {failed ? (
        <p className="bf-alert font-medium">
          {failed} {failed === 1 ? "message has" : "messages have"} failed. Retry below, or re-issue invitations and
          sign-in links.
        </p>
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState>No messages yet.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="portal-table min-w-[860px]">
            <thead>
              <tr>
                <th scope="col">Message</th>
                <th scope="col">State</th>
                <th scope="col">Attempts</th>
                <th scope="col">Created</th>
                <th scope="col">Detail</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((doc) => {
                const job = doc.data;
                return (
                  <tr key={doc.id}>
                    <td>
                      <span className="font-bold">{TEMPLATE_LABELS[job.template] ?? job.template}</span>
                      <br />
                      <span className="text-[14px]">To {job.recipient.type}</span>
                    </td>
                    <td>
                      <StatusPill tone={job.state === "failed" ? "warn" : job.state === "sent" ? "ink" : "plain"}>
                        {job.state}
                      </StatusPill>
                    </td>
                    <td>
                      {job.attempts} / {job.maxAttempts}
                    </td>
                    <td className="whitespace-nowrap">{formatDateTimeShort(job.createdAt)}</td>
                    <td className="text-[14px]">
                      {job.state === "sent" ? `Sent ${formatDateTimeShort(job.sentAt)}` : null}
                      {job.lastError ? (JOB_ERROR_LABELS[job.lastError] ?? job.lastError) : null}
                      {job.state === "pending" ? ` Next try ${formatDateTimeShort(job.nextAttemptAt)}` : null}
                    </td>
                    <td>
                      {job.state === "failed" && job.retryable ? (
                        <ActionButton
                          url="/api/admin/retailers/job.retry"
                          payload={{ id: doc.id }}
                          label="Retry"
                          variant="link"
                        />
                      ) : job.state === "failed" ? (
                        <span className="text-[14px]">Re-issue</span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
