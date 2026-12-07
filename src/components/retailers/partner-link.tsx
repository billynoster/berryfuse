"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { trackRetailEvent, type RetailEventProps } from "@/lib/retail/analytics";
import { HINT_COOKIE } from "@/lib/retail/cookies";
import { retailerPortal, retailerSignIn } from "@/lib/nav";

function hasPartnerHint(): boolean {
  return document.cookie.split(";").some((part) => part.trim() === `${HINT_COOKIE}=1`);
}

const noop = () => () => {};

/** "Retailer sign in", or "Open portal" for someone who signed in on this browser. The portal still checks access. */
export function usePartnerHint(): boolean {
  return useSyncExternalStore(noop, hasPartnerHint, () => false);
}

type PartnerLinkProps = {
  className?: string;
  source: NonNullable<RetailEventProps["source"]>;
  signInLabel?: string;
};

export function PartnerLink({ className, source, signInLabel = retailerSignIn.label }: PartnerLinkProps) {
  const partner = usePartnerHint();
  const target = partner ? retailerPortal : { ...retailerSignIn, label: signInLabel };
  return (
    <Link
      href={target.href}
      className={className}
      onClick={() => trackRetailEvent("retailers_cta_click", { cta: partner ? "open-portal" : "sign-in", source })}
    >
      {target.label}
    </Link>
  );
}
