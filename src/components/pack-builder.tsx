"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SwirlMark } from "@/components/swirl";
import { useCart } from "@/components/cart-provider";
import { packSize, products, slugs } from "@/lib/catalog";
import { getCartSnapshot } from "@/lib/cart-store";
import {
  decrement,
  draftFromCounts,
  draftTotal,
  emptyDraft,
  expandSlots,
  increment,
  isExact,
  oneOfEach,
  remainingSlots,
  type Draft,
} from "@/lib/pack";

function initialBuilderState(editId: string, flavor: string, source: "server" | "client") {
  const draft = emptyDraft(slugs);
  if (source !== "client") return { draft, note: "" };
  if (editId) {
    const line = getCartSnapshot().cart.lines.find((item) => item.id === editId && item.kind === "pack");
    if (line && line.kind === "pack") {
      return { draft: draftFromCounts(slugs, line.counts), note: "" };
    }
    return { draft, note: "That pack is not in this bag. You can build a new one." };
  }
  if (flavor && slugs.includes(flavor)) {
    return { draft: increment(draft, flavor, packSize), note: "" };
  }
  return { draft, note: "" };
}

export function PackBuilder() {
  const searchParams = useSearchParams();
  const { source } = useCart();
  const editId = searchParams.get("edit") ?? "";
  const flavor = searchParams.get("flavor") ?? "";

  return <PackForm key={`${source}:${editId}:${flavor}`} editId={editId} flavor={flavor} source={source} />;
}

function PackForm({
  editId,
  flavor,
  source,
}: {
  editId: string;
  flavor: string;
  source: "server" | "client";
}) {
  const router = useRouter();
  const { cart, addPack, replacePack } = useCart();
  const [draft, setDraft] = useState<Draft>(() => initialBuilderState(editId, flavor, source).draft);
  const [note, setNote] = useState(() => initialBuilderState(editId, flavor, source).note);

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
  const remaining = remainingSlots(draft, packSize);
  const complete = isExact(draft, packSize);
  const editLine = editId ? cart.lines.find((line) => line.id === editId && line.kind === "pack") : undefined;
  const slots = expandSlots(draft, slugs, packSize);

  function commit() {
    if (!complete) return;
    if (editLine && editId) {
      const replaced = replacePack(editId, draft);
      if (replaced) {
        router.push("/bag");
        return;
      }
      setNote("That pack is no longer in your bag.");
      return;
    }
    addPack(draft, 1);
    setNote("Added to your bag.");
  }

  return (
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <ol className="order-2 min-w-0 lg:order-1">
        {products.map((product) => {
          const count = draft[product.slug] ?? 0;
          return (
            <li key={product.slug} className="border-t-2 border-ink py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <SwirlMark first={product.firstHex} second={product.secondHex} className="h-10 w-10" />
                  <p className="min-w-0 font-flavor text-[clamp(26px,4vw,36px)] leading-none">
                    <span className="block">{product.berry}</span>
                    <span className="block">+ {product.partner}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:shrink-0">
                  <button
                    type="button"
                    className="pack-control inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink"
                    aria-label={`Remove one ${product.name}, ${count} in this pack`}
                    disabled={count === 0}
                    onClick={() => setDraft((current) => decrement(current, product.slug))}
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                  <span className="w-8 text-center text-[16px] font-bold tabular-nums" aria-hidden="true">
                    {count}
                  </span>
                  <button
                    type="button"
                    className="pack-control inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink"
                    aria-label={`Add one ${product.name}, ${count} in this pack`}
                    disabled={remaining === 0}
                    onClick={() => setDraft((current) => increment(current, product.slug, packSize))}
                  >
                    <span aria-hidden="true">+</span>
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <aside
        data-pack-summary
        className="sticky top-[9.25rem] z-20 order-1 border-b-2 border-ink bg-ivory py-4 lg:top-36 lg:order-2 lg:border-t-2 lg:border-b-0 lg:py-0 lg:pt-4"
      >
        <h2 className="text-[28px] leading-none lg:text-[40px]">Your pack</h2>
        <p className="mt-3" aria-live="polite" aria-atomic="true">
          {total} of {packSize} cans. {remaining === 0 ? "Ready to add." : `${remaining} remaining.`}
        </p>
        {editLine ? <p className="mt-2">Editing the pack in your bag.</p> : null}
        {note ? <p className="mt-2">{note}</p> : null}
        <ol className="mt-4 flex gap-2 lg:flex-col" aria-label="Cans in this pack">
          {slots.map((slug, index) => {
            const product = slug ? products.find((item) => item.slug === slug) : undefined;
            return (
              <li key={`${slug ?? "empty"}-${index}`} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="h-8 w-8 shrink-0 rounded-full border-2 border-ink"
                  style={{ backgroundColor: product?.surfaceHex ?? "transparent" }}
                />
                <span className="sr-only">{product ? product.name : "Empty"}</span>
                <span aria-hidden="true" className="hidden font-flavor text-[22px] leading-none lg:inline">
                  {product ? product.name : "Empty"}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-wrap gap-x-6">
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-[16px] font-bold underline"
            onClick={() => {
              setDraft(emptyDraft(slugs));
              setNote("");
            }}
          >
            Reset
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-[16px] font-bold underline"
            onClick={() => {
              setDraft(oneOfEach(slugs, packSize));
              setNote("");
            }}
          >
            One of each
          </button>
        </div>
        <button
          type="button"
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full border-2 border-ink bg-ink px-5 text-[16px] font-bold text-ivory disabled:bg-transparent disabled:text-ink"
          disabled={!complete}
          onClick={commit}
        >
          {editLine ? "Update pack" : "Add to bag"}
        </button>
      </aside>
    </div>
  );
}
