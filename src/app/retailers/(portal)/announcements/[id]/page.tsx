import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, paragraphs } from "@/lib/retail/format";
import { requirePartner } from "@/lib/retail/server-deps";
import { COLLECTIONS, type RetailAnnouncement } from "@/lib/retail/types";

export default async function AnnouncementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { deps } = await requirePartner(`/retailers/announcements/${encodeURIComponent(id)}`);
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) notFound();
  const announcement = await deps.db.get<RetailAnnouncement>(COLLECTIONS.announcements, id);
  if (!announcement || announcement.status !== "published") notFound();

  return (
    <article className="max-w-3xl">
      <Link href="/retailers/announcements" className="inline-flex min-h-11 items-center font-bold underline">
        ← All announcements
      </Link>
      <p className="mt-6 text-[14px] leading-5 font-bold">{formatDate(announcement.publishedAt)}</p>
      <h1 className="mt-2 text-[clamp(36px,4vw,56px)]">{announcement.title}</h1>
      <div className="mt-6 grid gap-4">
        {paragraphs(announcement.body).map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </div>
    </article>
  );
}
