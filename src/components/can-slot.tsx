import type { Product } from "@/lib/catalog";

type CanStage = "card" | "detail" | "poll" | "row" | "mini";

const stageClass: Record<CanStage, string> = {
  card: "h-72 sm:h-80 lg:h-96",
  detail: "h-96 sm:h-[32rem]",
  poll: "h-24",
  row: "h-40 sm:h-48",
  mini: "h-16",
};

type CanSlotProps = {
  product: Product;
  stage?: CanStage;
  decorative?: boolean;
};

/** Transparent can, same stage height and bottom baseline as its neighbors. */
export function CanSlot({ product, stage = "card", decorative = false }: CanSlotProps) {
  if (!product.cutout) {
    return <div className={stageClass[stage]} data-can-slot={product.cutoutFile} aria-hidden="true" />;
  }

  return (
    <div className={`flex shrink-0 items-end justify-center ${stageClass[stage]}`}>
      <img
        src={product.cutout.src}
        alt={decorative ? "" : `Berry Fuse ${product.name} sparkling can.`}
        width={product.cutout.width}
        height={product.cutout.height}
        className="can-photo"
      />
    </div>
  );
}
