"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { PRICING_COMING_SOON } from "@/config/commerce";
import { useCart } from "@/components/cart-provider";
import { emptyDraft, type Draft } from "@/lib/pack";
import { packSize, type Product, slugs } from "@/lib/catalog";
import { MAX_QUANTITY } from "@/lib/cart";
import { formatMoney } from "@/lib/pricing";

export function ProductPurchase({ product }: { product: Product }) {
  const { addSingle, addPack } = useCart();
  const radioName = useId();
  const [mode, setMode] = useState<"single" | "pack">("single");
  const [quantity, setQuantity] = useState(1);
  const unit =
    product.priceCents == null ? PRICING_COMING_SOON : formatMoney(product.priceCents, product.currency);

  function add() {
    if (mode === "single") {
      addSingle(product.slug, quantity);
      return;
    }
    const counts: Draft = emptyDraft(slugs);
    counts[product.slug] = packSize;
    addPack(counts, quantity);
  }

  return (
    <div className="mt-8 max-w-xl">
      <p className="text-[16px] leading-[22px] font-bold">{unit}</p>
      {product.size ? <p className="mt-2">{product.size}</p> : null}
      <p className="mt-2">Preview only. Nothing is charged.</p>

      <fieldset className="mt-8 border-0 p-0">
        <legend className="text-[16px] leading-[22px] font-bold">Pack selection</legend>
        <div className="mt-3 grid gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[16px] leading-[22px]">
            <input
              className="h-5 w-5 accent-ink"
              type="radio"
              name={radioName}
              value="single"
              checked={mode === "single"}
              onChange={() => setMode("single")}
            />
            Single can
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[16px] leading-[22px]">
            <input
              className="h-5 w-5 accent-ink"
              type="radio"
              name={radioName}
              value="pack"
              checked={mode === "pack"}
              onChange={() => setMode("pack")}
            />
            {packSize} of this flavor
          </label>
        </div>
      </fieldset>

      <div className="mt-6">
        <p className="text-[16px] leading-[22px] font-bold" id={`${radioName}-qty`}>
          Quantity
        </p>
        <p className="mt-1">
          {mode === "single" ? "Single cans." : `Each pack is ${packSize} cans of this flavor.`}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink"
            aria-label={mode === "single" ? "Fewer cans" : "Fewer packs"}
            disabled={quantity <= 1}
            onClick={() => setQuantity((current) => Math.max(1, current - 1))}
          >
            <span aria-hidden="true">−</span>
          </button>
          <span className="min-w-8 text-center text-[16px] font-bold tabular-nums" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink"
            aria-label={mode === "single" ? "More cans" : "More packs"}
            disabled={quantity >= MAX_QUANTITY}
            onClick={() => setQuantity((current) => Math.min(MAX_QUANTITY, current + 1))}
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-ink px-5 text-[16px] font-bold text-ivory sm:w-auto"
          onClick={add}
        >
          Add to bag
        </button>
        <Link href={`/build?flavor=${product.slug}`} className="inline-flex min-h-11 items-center font-bold underline">
          Mix this flavor into a pack
        </Link>
      </div>
    </div>
  );
}
