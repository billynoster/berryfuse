"use client";

import Link from "next/link";
import { PRICING_COMING_SOON } from "@/config/commerce";
import { useCart } from "@/components/cart-provider";
import { beginCheckout } from "@/lib/commerce";
import { CanImage } from "@/components/can-image";
import { MAX_QUANTITY } from "@/lib/cart";
import { getProduct, products } from "@/lib/catalog";
import { formatMoney, lineEstimateCents } from "@/lib/pricing";
import { commerceAdapter } from "@/lib/commerce";

function Stepper({
  label,
  quantity,
  onChange,
}: {
  label: string;
  quantity: number;
  onChange: (quantity: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink"
        aria-label={`Fewer ${label}`}
        disabled={quantity <= 1}
        onClick={() => onChange(quantity - 1)}
      >
        <span aria-hidden="true">−</span>
      </button>
      <span className="min-w-8 text-center text-[16px] font-bold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-ink text-[20px] leading-none text-ivory disabled:bg-transparent disabled:text-ink"
        aria-label={`More ${label}`}
        disabled={quantity >= MAX_QUANTITY}
        onClick={() => onChange(quantity + 1)}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

export function BagView({ variant }: { variant: "drawer" | "page" | "review" }) {
  const { cart, setQuantity, remove } = useCart();
  const quote = commerceAdapter.quote(cart, products, "USD");
  const prices = new Map(products.map((product) => [product.slug, product.priceCents]));
  const editable = variant !== "review";
  const checkout = variant === "review" ? beginCheckout() : null;

  return (
    <div className={variant === "drawer" ? "flex min-h-0 flex-1 flex-col" : "mt-8"}>
      <div className={variant === "drawer" ? "min-h-0 flex-1 overflow-y-auto" : ""}>
        <p className="text-[16px] leading-[22px] font-bold">Preview. Saved in this browser only.</p>
        {cart.lines.length === 0 ? (
          <div className="mt-6">
            <p>Your bag is empty.</p>
            <Link href="/flavors" className="mt-4 inline-flex min-h-11 items-center font-bold underline">
              Flavors
            </Link>
          </div>
        ) : (
          <ul className="mt-6 divide-y-2 divide-ink border-y-2 border-ink">
            {cart.lines.map((line) => {
              const estimate = quote.status === "estimate" ? lineEstimateCents(line, prices) : null;
              if (line.kind === "single") {
                const product = getProduct(line.slug);
                if (!product) return null;
                return (
                  <li key={line.id} className="flex gap-4 py-4">
                    <CanImage product={product} decorative maxWidth={72} sizes="72px" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/flavors/${product.slug}`} className="font-flavor text-[28px] leading-none underline">
                        <span className="block">{product.berry}</span>
                        <span className="block">+ {product.partner}</span>
                      </Link>
                      <p className="mt-2 text-[16px] leading-[22px] font-bold">
                        {estimate == null ? PRICING_COMING_SOON : formatMoney(estimate, "USD")}
                      </p>
                      {editable ? (
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                          <Stepper
                            label={`${product.name} cans`}
                            quantity={line.quantity}
                            onChange={(quantity) => setQuantity(line.id, quantity)}
                          />
                          <button
                            type="button"
                            className="inline-flex min-h-11 items-center font-bold underline"
                            onClick={() => remove(line.id)}
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <p className="mt-2">Quantity {line.quantity}</p>
                      )}
                    </div>
                  </li>
                );
              }

              return (
                <li key={line.id} className="py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <p className="font-flavor text-[28px] leading-none">Six-can pack</p>
                    {editable ? (
                      <Link
                        href={`/build?edit=${encodeURIComponent(line.id)}`}
                        className="inline-flex min-h-11 items-center font-bold underline"
                      >
                        Edit
                      </Link>
                    ) : null}
                  </div>
                  <ul className="mt-3 grid gap-1">
                    {products
                      .filter((product) => (line.counts[product.slug] ?? 0) > 0)
                      .map((product) => (
                        <li key={product.slug}>
                          {line.counts[product.slug]} {product.name}
                        </li>
                      ))}
                  </ul>
                  <p className="mt-2 text-[16px] leading-[22px] font-bold">
                    {estimate == null ? PRICING_COMING_SOON : formatMoney(estimate, "USD")}
                  </p>
                  {editable ? (
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Stepper
                        label="six-can packs"
                        quantity={line.quantity}
                        onChange={(quantity) => setQuantity(line.id, quantity)}
                      />
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center font-bold underline"
                        onClick={() => remove(line.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <p className="mt-2">Quantity {line.quantity}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {cart.lines.length > 0 ? (
      <div className={variant === "drawer" ? "border-t-2 border-ink pt-4" : "mt-8"}>
        {quote.status === "estimate" && quote.estimateCents != null ? (
          <div>
            <p className="text-[16px] leading-[22px] font-bold">
              Preview estimate {formatMoney(quote.estimateCents, quote.currency)}
            </p>
            <p className="mt-2 max-w-xl">{quote.message}</p>
          </div>
        ) : null}
        {quote.status === "missing-prices" ? <p className="text-[16px] leading-[22px] font-bold">{PRICING_COMING_SOON}</p> : null}

        {variant === "review" && cart.lines.length > 0 && checkout ? (
          <div className="mt-6">
            <p role="status" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-[16px] font-bold text-ivory">
              {checkout.reason}
            </p>
            <p className="mt-4 max-w-xl">This preview cannot place an order or take payment.</p>
            <Link href="/bag" className="mt-4 inline-flex min-h-11 items-center font-bold underline">
              Edit bag
            </Link>
          </div>
        ) : null}

        {variant === "page" && cart.lines.length > 0 ? (
          <Link
            href="/review"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-5 text-[16px] font-bold text-ivory no-underline"
          >
            Review order
          </Link>
        ) : null}

        {variant === "drawer" && cart.lines.length > 0 ? (
          <div className="mt-4 flex flex-col items-start gap-1">
            <Link href="/bag" className="inline-flex min-h-11 items-center font-bold underline">
              View bag
            </Link>
            <Link href="/review" className="inline-flex min-h-11 items-center font-bold underline">
              Review order
            </Link>
          </div>
        ) : null}

      </div>
      ) : null}
    </div>
  );
}
