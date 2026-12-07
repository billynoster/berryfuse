import Link from "next/link";
import type { ReactNode } from "react";
import { PortalShell } from "@/components/retailers/portal-shell";
import { partnerShellContext } from "@/lib/retail/server-deps";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({ title: "Partner portal" });

const partnerNav = [
  { href: "/retailers/dashboard", label: "Dashboard" },
  { href: "/retailers/products", label: "Products" },
  { href: "/retailers/samples", label: "Samples" },
  { href: "/retailers/resources", label: "Resources" },
  { href: "/retailers/announcements", label: "Announcements" },
  { href: "/retailers/locations", label: "Locations" },
  { href: "/retailers/support", label: "Support" },
  { href: "/retailers/settings", label: "Settings" },
] as const;

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const ctx = await partnerShellContext();
  if (!ctx) return children;
  return (
    <PortalShell
      homeHref="/retailers/dashboard"
      area="Partner portal"
      heading={ctx.business.name}
      nav={partnerNav}
      navLabel="Partner portal"
      account={
        <>
          <span className="hidden text-[14px] sm:inline">{ctx.viewer.email}</span>
          {ctx.viewer.memberships.length > 1 ? (
            <Link href="/retailers/select-business" className="inline-flex min-h-11 items-center font-bold underline">
              Switch business
            </Link>
          ) : null}
          {ctx.viewer.isAdmin ? (
            <Link href="/admin/retailers" className="inline-flex min-h-11 items-center font-bold underline">
              Admin
            </Link>
          ) : null}
        </>
      }
    >
      {children}
    </PortalShell>
  );
}
