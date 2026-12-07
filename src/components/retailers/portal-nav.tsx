"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isCurrentPath } from "@/lib/nav";

export type PortalNavItem = { href: string; label: string };

export function PortalNav({ items, label }: { items: readonly PortalNavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="portal-nav">
      <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {items.map((item) => {
          const exact = items.some((other) => other.href !== item.href && other.href.startsWith(`${item.href}/`));
          const current = exact ? pathname === item.href : isCurrentPath(item.href, pathname);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className="flex min-h-11 items-center rounded-full px-4 text-[16px] font-bold whitespace-nowrap hover:underline"
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
