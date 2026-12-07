import { ActionButton } from "@/components/retailers/action-button";
import { ResourceEditForm, ResourceUploadForm } from "@/components/retailers/admin-forms";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { labelFor, RESOURCE_KINDS } from "@/lib/retail/constants";
import { formatBytes, formatDate } from "@/lib/retail/format";
import { requireAdmin } from "@/lib/retail/server-deps";
import { COLLECTIONS, type RetailResource } from "@/lib/retail/types";

export default async function AdminResourcesPage() {
  const { deps } = await requireAdmin();
  const resources = (await deps.db.query<RetailResource>(COLLECTIONS.resources, { limit: 500 })).sort(
    (a, b) => b.data.updatedAt.getTime() - a.data.updatedAt.getTime(),
  );

  return (
    <div className="grid gap-8">
      <PageTitle
        title="Resources"
        intro={<p>Uploads start as drafts. Partners only see published files, through a signed-in download.</p>}
      />
      <section aria-labelledby="res-upload" className="portal-card">
        <h2 id="res-upload" className="mb-4 text-[28px]">
          Upload a file
        </h2>
        {deps.blobs ? (
          <ResourceUploadForm />
        ) : (
          <p className="bf-notice">
            File storage isn&apos;t configured. Set RETAIL_RESOURCES_BUCKET to enable uploads.
          </p>
        )}
      </section>
      {resources.length === 0 ? (
        <EmptyState>No resources yet.</EmptyState>
      ) : (
        <ul className="grid gap-4">
          {resources.map((doc) => {
            const resource = doc.data;
            const initial = {
              title: resource.title,
              description: resource.description,
              kind: resource.kind,
              usage: resource.usage,
              isConcept: resource.isConcept,
            };
            return (
              <li key={doc.id} className="portal-card grid gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusPill tone={resource.status === "published" ? "ink" : "plain"}>{resource.status}</StatusPill>
                  <span className="text-[20px] leading-7 font-bold">{resource.title}</span>
                  <span className="text-[14px]">
                    {labelFor(RESOURCE_KINDS, resource.kind)} · v{resource.version} · {resource.fileName} ·{" "}
                    {formatBytes(resource.bytes)} · updated {formatDate(resource.updatedAt)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-4">
                  {resource.status !== "published" ? (
                    <ActionButton
                      url="/api/admin/retailers/resource.publish"
                      payload={{ id: doc.id }}
                      label="Publish"
                      variant="ink"
                      confirm="Publish to every partner?"
                    />
                  ) : (
                    <ActionButton
                      url="/api/admin/retailers/resource.draft"
                      payload={{ id: doc.id }}
                      label="Unpublish"
                    />
                  )}
                  {resource.status !== "archived" ? (
                    <ActionButton
                      url="/api/admin/retailers/resource.archive"
                      payload={{ id: doc.id }}
                      label="Archive"
                      confirm="Archive this file? Partners will no longer see it."
                    />
                  ) : null}
                  <a
                    href={`/api/retailers/resources/${doc.id}`}
                    className="inline-flex min-h-11 items-center font-bold underline"
                  >
                    Download
                  </a>
                </div>
                <details>
                  <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">Edit details</summary>
                  <div className="mt-3">
                    <ResourceEditForm id={doc.id} initial={initial} />
                  </div>
                </details>
                {deps.blobs ? (
                  <details>
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">
                      Replace file (new version)
                    </summary>
                    <div className="mt-3">
                      <ResourceUploadForm replaceId={doc.id} initial={initial} />
                    </div>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
