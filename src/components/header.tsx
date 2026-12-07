"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/logo";
import { useCart } from "@/components/cart-provider";
import { commerceEnabled } from "@/config/features";
import { isCurrentPath, primaryNav } from "@/lib/nav";

const COMPACT_AFTER = 64;
const EXPAND_BEFORE = 16;

let compactNow = false;
let listening = false;
const compactListeners = new Set<() => void>();

function compactFor(scrollY: number, current: boolean) {
  return current ? scrollY > EXPAND_BEFORE : scrollY > COMPACT_AFTER;
}

function publishCompact() {
  const next = compactFor(window.scrollY, compactNow);
  if (next === compactNow) return;
  compactNow = next;
  for (const listener of compactListeners) listener();
}

function subscribeScroll(onStoreChange: () => void) {
  compactListeners.add(onStoreChange);
  if (!listening) {
    listening = true;
    compactNow = compactFor(window.scrollY, false);
    window.addEventListener("scroll", publishCompact, { passive: true });
  }
  return () => {
    compactListeners.delete(onStoreChange);
    if (compactListeners.size === 0 && listening) {
      window.removeEventListener("scroll", publishCompact);
      listening = false;
    }
  };
}

function compactSnapshot() {
  return compactNow;
}

export function Header() {
  const pathname = usePathname();
  const { canCount, bagOpen, openBag, bagButtonRef } = useCart();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [trackedBag, setTrackedBag] = useState(bagOpen);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const compact = useSyncExternalStore(subscribeScroll, compactSnapshot, () => false);

  if (bagOpen !== trackedBag) {
    setTrackedBag(bagOpen);
    if (bagOpen) setMenuPath(null);
  }

  const menuOpen = menuPath === pathname && !bagOpen;

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuPath(null);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const countLabel = `${canCount} ${canCount === 1 ? "can" : "cans"}`;

  return (
    <header className={compact ? "py-1" : "py-2"}>
      <div className="mx-auto flex w-full max-w-[1280px] items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 shrink-0 items-center py-1">
          <Logo
            tm
            className={
              compact
                ? "h-[35px] w-auto max-w-none sm:h-[50px]"
                : "h-10 w-auto max-w-none sm:h-[60px]"
            }
          />
        </Link>
        <nav aria-label="Primary" className="ml-8 hidden items-center gap-6 lg:flex">
          {primaryNav.map((item) => {
            const current = isCurrentPath(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-11 items-center text-[16px] font-medium ${current ? "underline" : "hover:underline"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link href="/#launch" aria-label="Notify me at launch" className="btn-ink px-3 text-[14px] sm:px-5 sm:text-[16px]">
            <span aria-hidden="true" className="sm:hidden">
              Notify me
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              Notify me at launch
            </span>
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex h-11 items-center px-2 text-[16px] font-medium lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuPath((current) => (current === pathname ? null : pathname))}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
          {commerceEnabled ? (
            <button
              ref={bagButtonRef}
              type="button"
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap px-3 text-[16px] font-medium"
              aria-expanded={bagOpen}
              aria-controls="bag-drawer"
              aria-label={`Bag, ${countLabel}`}
              onClick={() => {
                setMenuPath(null);
                openBag();
              }}
            >
              <span aria-hidden="true">Bag</span>
              <span
                aria-hidden="true"
                className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-ink px-1.5 text-[16px] leading-none font-bold text-ivory tabular-nums"
              >
                {canCount}
              </span>
            </button>
          ) : null}
        </div>
      </div>
      <nav
        id="mobile-menu"
        aria-label="Mobile"
        hidden={!menuOpen}
        className="flex flex-col px-4 py-2 lg:hidden"
      >
        {primaryNav.map((item) => {
          const current = isCurrentPath(item.href, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current ? "page" : undefined}
              className={`inline-flex min-h-11 items-center text-[16px] font-medium ${current ? "underline" : ""}`}
              onClick={() => setMenuPath(null)}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
