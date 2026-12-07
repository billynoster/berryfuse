import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/retailers/action-button";
import { currentViewer } from "@/lib/retail/server-deps";

export default async function SelectBusinessPage() {
  const { open, viewer } = await currentViewer();
  if (!open) notFound();
  if (!viewer) redirect("/retailers/sign-in?next=%2Fretailers%2Fselect-business");
  if (viewer.memberships.length === 0) redirect(viewer.isAdmin ? "/admin/retailers" : "/retailers/sign-in?no-access=1");

  return (
    <div className="max-w-2xl">
      <h1 className="text-[clamp(36px,4vw,56px)]">Choose a business.</h1>
      <p className="mt-6">
        You have access to more than one Berry Fuse partner account. Which one would you like to open?
      </p>
      <ul className="mt-8 grid gap-4">
        {viewer.memberships.map((item) => (
          <li key={item.id} className="portal-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[20px] leading-7 font-bold">{item.business.name}</p>
              <p className="text-[16px] leading-[22px]">
                {item.business.city}, {item.business.state}
              </p>
            </div>
            <ActionButton
              url="/api/retailers/portal/business.select"
              payload={{ businessId: item.membership.businessId }}
              label="Open"
              pendingLabel="Opening…"
              variant="ink"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
