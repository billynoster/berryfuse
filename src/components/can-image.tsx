import Image from "next/image";
import type { Product } from "@/lib/catalog";

type CanImageProps = {
  product: Product;
  decorative?: boolean;
  maxWidth?: number;
  sizes: string;
};

export function CanImage({ product, decorative = false, maxWidth = 220, sizes }: CanImageProps) {
  return (
    <Image
      src={product.image.src}
      alt={decorative ? "" : product.image.alt}
      width={product.image.width}
      height={product.image.height}
      sizes={sizes}
      unoptimized
      style={{ width: "100%", height: "auto", maxWidth, objectFit: "contain" }}
      className="mx-auto h-auto max-w-full object-contain"
    />
  );
}
