import Link from "next/link";
import { EmptyState, PageTitle } from "@/components/retailers/portal-shell";
import { formatDate, paragraphs } from "@/lib/retail/format";
import { publishedAnnouncements } from "@/lib/retail/queries";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function AnnouncementsPage() {
  const { deps } = await requirePartner("/retailers/announcements");
  const announcements = await publishedAnnouncements(deps);

  return (
    <div className="grid gap-10">
      <PageTitle title="Announcements" intro={<p>News from Berry Fuse as our launch takes shape.</p>} />
      {announcements.length === 0 ? (
        <EmptyState>No announcements yet.</EmptyState>
      ) : (
        <ol className="grid gap-4">
          {announcements.map((doc) => (
            <li key={doc.id} className="portal-card">
              <p className="text-[14px] leading-5 font-bold">{formatDate(doc.data.publishedAt)}</p>
              <h2 className="mt-1 text-[28px] leading-tight">
                <Link href={`/retailers/announcements/${doc.id}`} className="no-underline hover:underline">
                  {doc.data.title}
                </Link>
              </h2>
              <p className="mt-2 line-clamp-3">{paragraphs(doc.data.body)[0]}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
