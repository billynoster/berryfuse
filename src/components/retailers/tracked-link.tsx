"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { trackRetailEvent, type RetailEventProps } from "@/lib/retail/analytics";

type TrackedLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
  cta: NonNullable<RetailEventProps["cta"]>;
  source: NonNullable<RetailEventProps["source"]>;
};

export function TrackedLink({ href, className, children, cta, source }: TrackedLinkProps) {
  return (
    <Link href={href} className={className} onClick={() => trackRetailEvent("retailers_cta_click", { cta, source })}>
      {children}
    </Link>
  );
}

/** Scrolls to the inquiry heading and moves focus there. Works as a plain anchor without JavaScript. */
export function focusInquiryHeading() {
  const heading = document.getElementById("inquiry-heading");
  if (!heading) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  heading.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  heading.focus({ preventScroll: true });
}

type InquiryLinkProps = {
  className?: string;
  children: ReactNode;
  cta: "become-partner" | "share-interest";
};

export function InquiryLink({ className, children, cta }: InquiryLinkProps) {
  return (
    <a
      href="#inquiry"
      className={className}
      onClick={(event) => {
        event.preventDefault();
        trackRetailEvent("retailers_cta_click", { cta, source: "retailers" });
        focusInquiryHeading();
      }}
    >
      {children}
    </a>
  );
}

export function RetailersViewEvent() {
  useEffect(() => {
    trackRetailEvent("retailers_view", { source: "retailers" });
  }, []);
  return null;
}
