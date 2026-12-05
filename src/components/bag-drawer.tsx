"use client";

import { useEffect, useRef } from "react";
import { BagView } from "@/components/bag-view";
import { useCart } from "@/components/cart-provider";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
].join(",");

export function BagDrawer() {
  const { bagOpen, closeBag } = useCart();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!bagOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const panel = dialog;

    function focusable() {
      return [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => !element.hasAttribute("disabled") && element.tabIndex !== -1,
      );
    }

    dialog.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeBag();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [bagOpen, closeBag]);

  if (!bagOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        aria-label="Close bag"
        tabIndex={-1}
        className="absolute inset-0 cursor-default bg-ink/40"
        onClick={closeBag}
      />
      <div
        ref={dialogRef}
        id="bag-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bag-title"
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-[440px] flex-col bg-ivory px-6 py-6 outline-none"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="bag-title">Your bag</h2>
          <button type="button" className="inline-flex h-11 items-center px-3 text-[16px] font-bold" onClick={closeBag}>
            Close
          </button>
        </div>
        <BagView variant="drawer" />
      </div>
    </div>
  );
}
