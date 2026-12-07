import { ActionButton } from "@/components/retailers/action-button";
import { EditableLocation, LocationForm } from "@/components/retailers/location-form";
import { EmptyState, PageTitle, StatusPill } from "@/components/retailers/portal-shell";
import { partnerLocations } from "@/lib/retail/queries";
import { requirePartner } from "@/lib/retail/server-deps";

export default async function LocationsPage() {
  const { deps, ctx } = await requirePartner("/retailers/locations");
  const locations = await partnerLocations(deps, ctx.businessId);

  return (
    <div className="grid gap-10">
      <PageTitle
        title="Locations"
        intro={
          <p>
            Where you&apos;d stock Berry Fuse and where samples would go. Locations stay private. We won&apos;t list
            your store publicly without asking you first.
          </p>
        }
      />

      <section aria-labelledby="locations-list">
        <h2 id="locations-list" className="sr-only">
          Your locations
        </h2>
        {locations.length === 0 ? (
          <EmptyState>No locations yet. Add your first one below.</EmptyState>
        ) : (
          <ul className="grid gap-4">
            {locations.map((doc) => {
              const location = doc.data;
              return (
                <li key={doc.id} className={`portal-card ${location.archived ? "opacity-75" : ""}`}>
                  <EditableLocation
                    id={doc.id}
                    initial={{
                      name: location.name,
                      street: location.street,
                      street2: location.street2 ?? "",
                      city: location.city,
                      state: location.state,
                      zip: location.zip,
                      phone: location.phone ?? "",
                      email: location.email ?? "",
                    }}
                  >
                    <div>
                      <p className="flex flex-wrap items-center gap-3 text-[20px] leading-7 font-bold">
                        {location.name}
                        {location.archived ? <StatusPill>Archived</StatusPill> : null}
                      </p>
                      <address className="mt-1 text-[16px] leading-[22px] not-italic">
                        {location.street}
                        {location.street2 ? `, ${location.street2}` : ""}
                        <br />
                        {location.city}, {location.state} {location.zip}
                      </address>
                    </div>
                  </EditableLocation>
                  <div className="mt-3">
                    <ActionButton
                      url="/api/retailers/portal/locations.archive"
                      payload={{ id: doc.id, archived: !location.archived }}
                      label={location.archived ? "Restore" : "Archive"}
                      variant="link"
                      confirm={location.archived ? undefined : `Archive ${location.name}? You can restore it later.`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="add-location" className="portal-card">
        <h2 id="add-location" className="mb-6 text-[32px]">
          Add a location
        </h2>
        <LocationForm submitLabel="Add location" />
      </section>
    </div>
  );
}
