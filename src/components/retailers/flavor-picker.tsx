"use client";

import { CanSlot } from "@/components/can-slot";
import { SwirlMark } from "@/components/swirl";
import { products } from "@/lib/catalog";
import { trackRetailEvent } from "@/lib/retail/analytics";
import { FLAVOR_IDS } from "@/lib/retail/constants";
import { selectAllFlavors, selectionSummary, toggleFlavor } from "@/lib/retail/flavor-selection";

type FlavorPickerProps = {
  selection: string[];
  onChange: (next: string[]) => void;
  /** "cans" is the editorial selector; "compact" is the list inside the inquiry form. */
  variant: "cans" | "compact";
  idPrefix: string;
  disabled?: boolean;
};

export function FlavorPicker({ selection, onChange, variant, idPrefix, disabled }: FlavorPickerProps) {
  const summary = selectionSummary(selection.length, FLAVOR_IDS.length);
  const toggle = (slug: string) => {
    const next = toggleFlavor(selection, slug, FLAVOR_IDS);
    onChange(next);
    trackRetailEvent("retail_flavor_toggle", { count: next.length });
  };

  const controls = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button
        type="button"
        className="btn-line disabled:opacity-60"
        disabled={disabled || selection.length === FLAVOR_IDS.length}
        onClick={() => onChange(selectAllFlavors(FLAVOR_IDS))}
      >
        Select all six
      </button>
      <button
        type="button"
        className="inline-flex min-h-11 items-center px-2 font-bold underline disabled:no-underline disabled:opacity-60"
        disabled={disabled || selection.length === 0}
        onClick={() => onChange([])}
      >
        Clear
      </button>
      <p className="text-[16px] font-bold" aria-live="polite" id={`${idPrefix}-count`}>
        {summary}
      </p>
    </div>
  );

  if (variant === "compact") {
    return (
      <fieldset aria-describedby={`${idPrefix}-count`}>
        <legend className="text-[16px] leading-[22px] font-bold">
          Flavors you&apos;d like to stock <span className="font-medium">(optional)</span>
        </legend>
        <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
          {products.map((product) => (
            <li key={product.slug}>
              <label className="flex min-h-11 items-center gap-3 text-[16px] font-medium">
                <input
                  type="checkbox"
                  className="bf-check"
                  checked={selection.includes(product.slug)}
                  disabled={disabled}
                  onChange={() => toggle(product.slug)}
                />
                <SwirlMark first={product.firstHex} second={product.secondHex} className="h-6 w-6" />
                {product.name}
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-2">{controls}</div>
      </fieldset>
    );
  }

  return (
    <fieldset aria-describedby={`${idPrefix}-count`}>
      <legend className="sr-only">Flavors you would stock</legend>
      {controls}
      <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {products.map((product) => {
          const checked = selection.includes(product.slug);
          return (
            <li key={product.slug} className="min-w-0">
              <label
                className="retail-flavor flex h-full cursor-pointer flex-col gap-3 p-4"
                style={{ backgroundColor: product.surfaceHex }}
              >
                <span className="flex items-start justify-between gap-2">
                  <SwirlMark first={product.firstHex} second={product.secondHex} className="h-7 w-7" />
                  <span className="retail-check" aria-hidden="true">
                    ✓
                  </span>
                </span>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(product.slug)}
                />
                <CanSlot product={product} stage="row" decorative />
                <span className="font-flavor text-[28px] leading-none">
                  <span className="block">{product.berry}</span>
                  <span className="block">+ {product.partner}</span>
                </span>
                <span className="text-[14px] leading-5 font-bold" aria-hidden="true">
                  {checked ? "Selected" : "Select"}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
