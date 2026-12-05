import type { Metadata } from "next";
import Link from "next/link";
import { products } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Flavor not found",
};

export default function MissingFlavor() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6">
      <h1>That flavor is not in the lineup</h1>
      <p className="mt-6 max-w-xl">Berry Fuse has six pairings. Choose one of these.</p>
      <ul className="mt-8 grid gap-2 sm:grid-cols-2">
        {products.map((product) => (
          <li key={product.slug}>
            <Link href={`/flavors/${product.slug}`} className="inline-flex min-h-11 items-center font-bold underline">
              {product.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
