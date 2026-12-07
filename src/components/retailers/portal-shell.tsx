import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/retailers/action-button";
import { PortalNav, type PortalNavItem } from "@/components/retailers/portal-nav";

type PortalShellProps = {
  homeHref: string;
  area: string;
  heading: ReactNode;
  account: ReactNode;
  nav: readonly PortalNavItem[];
  navLabel: string;
  children: ReactNode;
};

/** Shared frame for the partner portal and founder admin: Vintage Orchard colors, no public header. */
export function PortalShell({ homeHref, area, heading, account, nav, navLabel, children }: PortalShellProps) {
  return (
    <div className="min-h-dvh bg-ivory">
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link href={homeHref} className="inline-flex min-h-11 items-center" aria-label={`${area} home`}>
            <Logo tm className="h-10 w-auto max-w-none" />
          </Link>
          <div className="min-w-0">
            <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{area.toUpperCase()}</p>
            <p className="truncate text-[16px] leading-[22px] font-medium">{heading}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-x-4 text-[16px]">
            {account}
            <SignOutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-10">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <PortalNav items={nav} label={navLabel} />
        </div>
        <main id="main" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </main>
      </div>
      <footer className="border-t-2 border-ink">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap gap-x-6 px-4 py-4 text-[14px] leading-5 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center underline">
            berryfuse.com
          </Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center underline">
            Privacy
          </Link>
          <span className="inline-flex min-h-11 items-center">
            Pre-launch. Nothing here is an order or a reservation.
          </span>
        </div>
      </footer>
    </div>
  );
}

export function PageTitle({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        <h1 className="text-[clamp(36px,4vw,56px)]">{title}</h1>
        {intro ? <div className="mt-4 text-[18px] leading-7">{intro}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function StatusPill({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "ink" | "warn" }) {
  const toneClass = tone === "ink" ? "bg-ink text-ivory" : tone === "warn" ? "border-[#ae082d] text-[#ae082d]" : "";
  return <span className={`status-pill ${toneClass}`}>{children}</span>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="portal-card text-[16px] leading-[22px]">{children}</p>;
}
