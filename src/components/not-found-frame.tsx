"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { isPortalPath } from "@/lib/nav";

/** Portal and admin paths hide the public header, so their 404 brings its own landmark and way home. */
export function NotFoundFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (!isPortalPath(pathname)) return <>{children}</>;
  return (
    <>
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex w-full max-w-[1280px] px-4 py-3 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center" aria-label="Berry Fuse home">
            <Logo tm className="h-10 w-auto max-w-none" />
          </Link>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
    </>
  );
}
