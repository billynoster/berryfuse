export const primaryNav = [
  { href: "/flavors", label: "Flavors" },
  { href: "/build", label: "Build your six" },
  { href: "/story", label: "Our story" },
  { href: "/retailers", label: "For retailers" },
] as const;

export const footerNav = [
  ...primaryNav,
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
] as const;

export const retailerSignIn = { href: "/retailers/sign-in", label: "Retailer sign in" } as const;
export const retailerPortal = { href: "/retailers/dashboard", label: "Open portal" } as const;

/** Partner portal and founder admin render their own shell instead of the public header and footer. */
export const portalPathPrefixes = [
  "/admin",
  "/retailers/dashboard",
  "/retailers/products",
  "/retailers/samples",
  "/retailers/resources",
  "/retailers/announcements",
  "/retailers/locations",
  "/retailers/settings",
  "/retailers/support",
  "/retailers/onboarding",
  "/retailers/select-business",
] as const;

export function isPortalPath(pathname: string): boolean {
  return portalPathPrefixes.some((prefix) => isCurrentPath(prefix, pathname));
}

export function isCurrentPath(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
