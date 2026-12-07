import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/retailers/action-button";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata({ title: "Partner setup" });

export default function SetupLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-ivory">
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex w-full max-w-[1100px] items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/retailers/dashboard" className="inline-flex min-h-11 items-center" aria-label="Partner portal">
            <Logo tm className="h-10 w-auto max-w-none" />
          </Link>
          <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">PARTNER SETUP</p>
          <div className="ml-auto">
            <SignOutButton />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1100px] px-4 py-10 outline-none sm:px-6 sm:py-16">
        {children}
      </main>
    </div>
  );
}
