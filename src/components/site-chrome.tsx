"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isPortalPath } from "@/lib/nav";

/** Public header and footer. The partner portal and founder admin render their own shell. */
export function PublicChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return isPortalPath(pathname) ? null : <>{children}</>;
}

/** Portal and admin layouts render their own `main` beside their navigation. */
export function MainRegion({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (isPortalPath(pathname)) return <>{children}</>;
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {children}
    </main>
  );
}
