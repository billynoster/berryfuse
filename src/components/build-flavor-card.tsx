import { SwirlMark } from "@/components/swirl";
import type { Product } from "@/lib/catalog";

type BuildFlavorCardProps = {
  product: Product;
  index: number;
  count: number;
  total: number;
  packSize: number;
  locked: boolean;
  onAdd: () => void;
  onRemove: () => void;
};

export function BuildFlavorCard({
  product,
  index,
  count,
  total,
  packSize,
  locked,
  onAdd,
  onRemove,
}: BuildFlavorCardProps) {
  const number = String(index + 1).padStart(2, "0");
  const full = total >= packSize;

  return (
    <li
      className={`build-card flex h-full min-w-0 flex-col p-3 sm:p-4 ${count > 0 ? "build-card-selected" : ""}`}
      style={{ backgroundColor: product.surfaceHex }}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] leading-5 font-bold tracking-[0.18em] sm:text-[14px]">{number}</span>
        <SwirlMark first={product.firstHex} second={product.secondHex} className="h-7 w-7 sm:h-8 sm:w-8" />
      </div>
      {product.cutout ? (
        <div className="build-can build-can-card">
          <img
            src={product.cutout.src}
            alt=""
            width={product.cutout.width}
            height={product.cutout.height}
          />
        </div>
      ) : (
        <div className="build-can build-can-card" data-can-slot={product.cutoutFile} />
      )}
      <div className="mt-auto pt-3 lg:pt-4">
        <p className="text-center font-flavor text-[22px] leading-[0.95] sm:text-[26px] lg:text-[30px]">
          <span className="block">{product.berry}</span>
          <span className="block">+ {product.partner}</span>
        </p>
        <div className="mt-3 flex items-center justify-center gap-1.5 sm:gap-2">
          <button
            type="button"
            className="pack-control inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink text-[22px] leading-none text-ivory disabled:bg-transparent disabled:text-ink disabled:outline disabled:outline-2 disabled:outline-ink"
            aria-label={`Remove one ${product.name}, ${count} selected`}
            disabled={locked || count === 0}
            onClick={onRemove}
          >
            <span aria-hidden="true">−</span>
          </button>
          <span key={count} className="build-qty w-8 text-center text-[16px] font-bold tabular-nums" aria-hidden="true">
            {count}
          </span>
          <button
            type="button"
            className="pack-control inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink text-[22px] leading-none text-ivory disabled:bg-transparent disabled:text-ink disabled:outline disabled:outline-2 disabled:outline-ink"
            aria-label={`Add one ${product.name}, ${count} selected`}
            disabled={locked || full}
            onClick={onAdd}
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>
      </div>
    </li>
  );
}
