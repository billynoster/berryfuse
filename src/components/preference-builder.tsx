"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CanSlot } from "@/components/can-slot";
import { submitFlavorPicks } from "@/lib/engagement";
import { getProduct, packSize, products, slugs } from "@/lib/catalog";
import {
  decrement,
  draftTotal,
  emptyDraft,
  expandSlots,
  increment,
  isExact,
  oneOfEach,
  type Draft,
} from "@/lib/pack";
import {
  getPicksSnapshot,
  getServerPicksSnapshot,
  parsePicks,
  selectionLabel,
  subscribePicks,
  writePicks,
} from "@/lib/picks";

export function PreferenceBuilder() {
  const searchParams = useSearchParams();
  const flavor = searchParams.get("flavor") ?? "";
  return <PreferenceForm key={flavor} flavor={flavor} />;
}

function PreferenceForm({ flavor }: { flavor: string }) {
  const router = useRouter();
  const raw = useSyncExternalStore(subscribePicks, getPicksSnapshot, getServerPicksSnapshot);
  const stored = parsePicks(raw, slugs, packSize);
  const [decision, setDecision] = useState<"idle" | "keep">("idle");
  const [status, setStatus] = useState("");

  const known = slugs.includes(flavor);
  const storedTotal = draftTotal(stored);
  const asking = known && storedTotal > 0 && decision === "idle";
  const draft =
    asking || decision === "keep" || !known || storedTotal > 0
      ? stored
      : increment(emptyDraft(slugs), flavor, packSize);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingTop;
    function update() {
      const header = document.querySelector("[data-sticky-header]");
      const summary = document.querySelector("[data-pack-summary]");
      const headerHeight = header?.getBoundingClientRect().height ?? 0;
      const summaryCovers = Boolean(summary) && window.innerWidth < 1024;
      const summaryHeight = summaryCovers ? (summary?.getBoundingClientRect().height ?? 0) : 0;
      const offset = Math.ceil(headerHeight + summaryHeight + 16);
      root.style.scrollPaddingTop = `${offset}px`;
      document.querySelectorAll(".pack-control").forEach((element) => {
        if (element instanceof HTMLElement) element.style.scrollMarginTop = `${offset}px`;
      });
    }
    update();
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      root.style.scrollPaddingTop = previous;
    };
  }, []);

  const total = draftTotal(draft);
  const ready = isExact(draft, packSize);
  const slots = expandSlots(draft, slugs, packSize);
  const incoming = known ? getProduct(flavor) : undefined;

  function persist(next: Draft) {
    writePicks(next);
    setStatus("");
    setDecision("keep");
  }

  return (
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <ol className="order-2 min-w-0 lg:order-1">
        {products.map((product) => {
          const count = draft[product.slug] ?? 0;
          return (
            <li key={product.slug} className="border-t border-ink/20 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <CanSlot product={product} stage="poll" decorative />
                  <p className="min-w-0 font-flavor text-[clamp(26px,4vw,36px)] leading-none">
                    <span className="block">{product.berry}</span>
                    <span className="block">+ {product.partner}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:shrink-0">
                  <button
                    type="button"
                    className="pack-control inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink disabled:outline disabled:outline-2 disabled:outline-ink"
                    aria-label={`Remove one ${product.name}, ${count} selected`}
                    disabled={count === 0 || asking}
                    onClick={() => persist(decrement(draft, product.slug))}
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                  <span className="w-8 text-center text-[16px] font-bold tabular-nums" aria-hidden="true">
                    {count}
                  </span>
                  <button
                    type="button"
                    className="pack-control inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink disabled:outline disabled:outline-2 disabled:outline-ink"
                    aria-label={`Add one ${product.name}, ${count} selected`}
                    disabled={total >= packSize || asking}
                    onClick={() => persist(increment(draft, product.slug, packSize))}
                  >
                    <span aria-hidden="true">+</span>
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <aside data-pack-summary className="sticky top-24 z-20 order-1 bg-ivory py-4 lg:order-2">
        <h2 className="text-[clamp(34px,4vw,48px)]">Your six</h2>
        <p className="mt-3" aria-live="polite" aria-atomic="true">
          {selectionLabel(total, packSize)}
        </p>
        <p className="mt-2">This does not place an order or reserve a product.</p>
        {asking && incoming ? (
          <div className="mt-4">
            <p>You already have picks in this browser. Replace them with one {incoming.name}?</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" className="btn-ink" onClick={() => setDecision("keep")}>
                Keep my picks
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 items-center font-bold underline"
                onClick={() => persist(increment(emptyDraft(slugs), flavor, packSize))}
              >
                Start with {incoming.berry}
              </button>
            </div>
          </div>
        ) : null}
        <ol className="mt-4 grid grid-cols-6 gap-2 lg:grid-cols-3" aria-label="Cans in this selection">
          {slots.map((slug, index) => {
            const product = slug ? getProduct(slug) : undefined;
            return (
              <li key={`${slug ?? "empty"}-${index}`} className="flex h-24 items-end">
                {product ? (
                  <CanSlot product={product} stage="poll" />
                ) : (
                  <span className="sr-only">Empty</span>
                )}
                {product ? null : (
                  <span aria-hidden="true" className="block h-8 w-full" style={{ backgroundColor: "rgb(73 12 50 / 0.12)" }} />
                )}
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-wrap gap-x-6">
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-bold underline"
            onClick={() => {
              writePicks(emptyDraft(slugs));
              setDecision("keep");
              setStatus("");
              router.replace("/build");
            }}
          >
            Clear selection
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-bold underline"
            onClick={() => persist(oneOfEach(slugs, packSize))}
          >
            One of each
          </button>
        </div>
        <button
          type="button"
          className="btn-ink mt-4 w-full disabled:bg-transparent disabled:text-ink disabled:outline disabled:outline-2 disabled:outline-ink"
          disabled={!ready || asking}
          onClick={() => {
            if (!ready) return;
            writePicks(draft);
            setStatus(submitFlavorPicks().message);
          }}
        >
          Share my picks
        </button>
        <p className="mt-3" role="status">
          {status}
        </p>
      </aside>
    </div>
  );
}
