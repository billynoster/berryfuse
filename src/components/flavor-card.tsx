import Link from "next/link";
import { CanSlot } from "@/components/can-slot";
import { SwirlMark } from "@/components/swirl";
import type { Product } from "@/lib/catalog";

type FlavorCardProps = {
  product: Product;
  index: number;
  showDescriptor?: boolean;
};

export function FlavorCard({ product, index, showDescriptor = false }: FlavorCardProps) {
  const number = String(index + 1).padStart(2, "0");
  return (
    <Link
      href={`/flavors/${product.slug}`}
      className="flavor-card flex h-full min-w-0 flex-col gap-5 p-5 no-underline sm:p-6"
      style={{ backgroundColor: product.surfaceHex }}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="text-[14px] leading-5 font-bold tracking-[0.18em]">{number}</span>
        <SwirlMark first={product.firstHex} second={product.secondHex} className="h-8 w-8" />
      </span>
      <CanSlot product={product} stage="card" />
      <span className="mt-auto font-flavor text-[clamp(32px,4vw,48px)] leading-none">
        <span className="block">{product.berry}</span>
        <span className="block">+ {product.partner}</span>
      </span>
      {showDescriptor ? <span className="text-[16px] leading-[22px] font-medium">{product.descriptor}</span> : null}
      <span className="card-arrow inline-flex min-h-11 items-center text-[16px] font-bold" aria-hidden="true">
        →
      </span>
    </Link>
  );
}
