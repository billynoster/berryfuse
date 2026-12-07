import { ActionButton } from "@/components/retailers/action-button";
import { AnnouncementForm } from "@/components/retailers/admin-forms";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { formatDate } from "@/lib/retail/format";
import { requireAdmin } from "@/lib/retail/server-deps";
import { COLLECTIONS, type RetailAnnouncement } from "@/lib/retail/types";

export default async function AdminAnnouncementsPage() {
  const { deps } = await requireAdmin();
  const announcements = (await deps.db.query<RetailAnnouncement>(COLLECTIONS.announcements, { limit: 500 })).sort(
    (a, b) => b.data.updatedAt.getTime() - a.data.updatedAt.getTime(),
  );

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Announcements"
        intro={<p>Drafts stay private. Published announcements appear on every partner dashboard. No email is sent.</p>}
      />
      <section aria-labelledby="ann-new" className="portal-card">
        <h2 id="ann-new" className="mb-4 text-[28px]">
          New announcement
        </h2>
        <AnnouncementForm />
      </section>
      {announcements.length === 0 ? (
        <EmptyState>No announcements yet.</EmptyState>
      ) : (
        <ul className="grid gap-4">
          {announcements.map((doc) => (
            <li key={doc.id} className="portal-card grid gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill tone={doc.data.status === "published" ? "ink" : "plain"}>{doc.data.status}</StatusPill>
                <span className="text-[20px] leading-7 font-bold">{doc.data.title}</span>
                <span className="text-[14px]">
                  {doc.data.publishedAt
                    ? `Published ${formatDate(doc.data.publishedAt)}`
                    : `Updated ${formatDate(doc.data.updatedAt)}`}
                </span>
              </div>
              <div className="flex flex-wrap gap-4">
                {doc.data.status !== "published" ? (
                  <ActionButton
                    url="/api/admin/retailers/announcement.publish"
                    payload={{ id: doc.id }}
                    label="Publish"
                    variant="ink"
                    confirm="Publish to every partner?"
                  />
                ) : (
                  <ActionButton
                    url="/api/admin/retailers/announcement.draft"
                    payload={{ id: doc.id }}
                    label="Unpublish"
                  />
                )}
                {doc.data.status !== "archived" ? (
                  <ActionButton
                    url="/api/admin/retailers/announcement.archive"
                    payload={{ id: doc.id }}
                    label="Archive"
                  />
                ) : null}
              </div>
              <details>
                <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">Edit</summary>
                <div className="mt-3">
                  <AnnouncementForm id={doc.id} title={doc.data.title} body={doc.data.body} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
