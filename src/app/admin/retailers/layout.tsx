import Link from "next/link";
import type { ReactNode } from "react";
import { PortalShell } from "@/components/retailers/portal-shell";
import { requireAdmin } from "@/lib/retail/server-deps";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({ title: "Retail admin" });

const adminNav = [
  { href: "/admin/retailers", label: "Inquiries" },
  { href: "/admin/retailers/businesses", label: "Businesses" },
  { href: "/admin/retailers/samples", label: "Samples" },
  { href: "/admin/retailers/resources", label: "Resources" },
  { href: "/admin/retailers/announcements", label: "Announcements" },
  { href: "/admin/retailers/support", label: "Support" },
  { href: "/admin/retailers/notifications", label: "Notifications" },
  { href: "/admin/retailers/insights", label: "Insights" },
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { admin } = await requireAdmin();
  return (
    <PortalShell
      homeHref="/admin/retailers"
      area="Retail admin"
      heading="Founder administration"
      nav={adminNav}
      navLabel="Retail admin"
      account={
        <>
          <span className="hidden text-[14px] sm:inline">{admin.email}</span>
          {admin.memberships.length ? (
            <Link href="/retailers/dashboard" className="inline-flex min-h-11 items-center font-bold underline">
              Partner view
            </Link>
          ) : null}
        </>
      }
    >
      {children}
    </PortalShell>
  );
}
