export const primaryNav = [
  { href: "/flavors", label: "Flavors" },
  { href: "/build", label: "Build your six" },
  { href: "/story", label: "Our story" },
] as const;

export const footerNav = [
  ...primaryNav,
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
  { href: "/retail", label: "Retail inquiries" },
  { href: "/privacy", label: "Privacy" },
] as const;

export function isCurrentPath(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
