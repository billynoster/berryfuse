import { CanOutline } from "@/components/can-outline";
import { getProduct } from "@/lib/catalog";

type SixPreviewProps = {
  slots: Array<string | null>;
  size?: "bar" | "summary" | "done";
  onRemove?: (index: number) => void;
  label?: string;
};

const sizeClass = {
  bar: "build-can build-can-bar",
  summary: "build-can build-can-summary",
  done: "build-can build-can-done",
} as const;

export function SixPreview({ slots, size = "summary", onRemove, label = "Cans in this selection" }: SixPreviewProps) {
  const seen = new Map<string, number>();

  return (
    <ol
      aria-label={size === "bar" ? undefined : label}
      aria-hidden={size === "bar" ? true : undefined}
      className={`grid list-none p-0 ${size === "bar" ? "grid-cols-6 gap-0.5" : "grid-cols-3 gap-3"}`}
    >
      {slots.map((slug, index) => {
        const product = slug ? getProduct(slug) : undefined;
        const occurrence = slug ? (seen.get(slug) ?? 0) : 0;
        if (slug) seen.set(slug, occurrence + 1);
        const key = slug ? `${slug}-${occurrence}` : `empty-${index}`;
        const can = product?.cutout ? (
          <span className={sizeClass[size]}>
            <img
              src={product.cutout.src}
              alt={onRemove || size === "bar" ? "" : `Berry Fuse ${product.name} sparkling can.`}
              width={product.cutout.width}
              height={product.cutout.height}
              className={onRemove ? "build-slot-in" : undefined}
              style={onRemove ? { viewTransitionName: `pick-${slug}-${occurrence}` } : undefined}
            />
          </span>
        ) : (
          <span className={`${sizeClass[size]} text-ink/45`}>
            <CanOutline className="h-full w-auto" />
          </span>
        );

        return (
          <li key={key} className="min-w-0">
            {product && onRemove ? (
              <button
                type="button"
                className="pack-control flex min-h-11 w-full items-end justify-center"
                aria-label={`Remove one ${product.name} from your picks`}
                onClick={() => onRemove(index)}
              >
                {can}
              </button>
            ) : (
              can
            )}
            {product || size === "bar" ? null : <span className="sr-only">Empty</span>}
          </li>
        );
      })}
    </ol>
  );
}
