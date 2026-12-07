import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { labelFor, RESOURCE_KINDS } from "@/lib/retail/constants";
import { formatBytes, formatDate } from "@/lib/retail/format";
import { publishedResources } from "@/lib/retail/queries";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function ResourcesPage() {
  const { deps } = await requirePartner("/retailers/resources");
  const resources = await publishedResources(deps);

  return (
    <div className="grid gap-10">
      <PageTitle
        title="Resources"
        intro={
          <p>
            Imagery and materials for planning. Files marked Concept show products still in development, so check the
            usage notes before sharing them.
          </p>
        }
      />
      {resources.length === 0 ? (
        <EmptyState>
          Nothing here yet. We&apos;ll add product imagery and merchandising files as they&apos;re ready.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {resources.map((doc) => {
            const resource = doc.data;
            return (
              <li key={doc.id} className="portal-card grid content-start gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill>{labelFor(RESOURCE_KINDS, resource.kind)}</StatusPill>
                  {resource.isConcept ? <StatusPill tone="warn">Concept</StatusPill> : null}
                </div>
                <h2 className="text-[24px] leading-tight">{resource.title}</h2>
                {resource.description ? <p className="text-[16px] leading-[22px]">{resource.description}</p> : null}
                <div className="text-[16px] leading-[22px]">
                  <p className="font-bold">How to use it</p>
                  <p className="whitespace-pre-line">{resource.usage}</p>
                </div>
                <p className="text-[14px] leading-5">
                  Version {resource.version} · {formatBytes(resource.bytes)} · Updated {formatDate(resource.updatedAt)}
                </p>
                <a href={`/api/retailers/resources/${doc.id}`} className="btn-ink w-fit" download>
                  Download <span className="sr-only">{resource.title}</span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
