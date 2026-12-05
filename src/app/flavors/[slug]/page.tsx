import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CanSlot } from "@/components/can-slot";
import { ProductPurchase } from "@/components/product-purchase";
import { SwirlMark } from "@/components/swirl";
import { commerceEnabled } from "@/config/features";
import { getProduct, otherProducts, products } from "@/lib/catalog";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return { title: "Flavor not found" };
  return {
    title: product.name,
    description: `${product.name}. ${product.descriptor}. A Berry Fuse sparkling pairing still in development.`,
  };
}

export default async function FlavorPage({ params }: PageProps) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();
  const others = otherProducts(product.slug);

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6">
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <div className="min-w-0 p-6" style={{ backgroundColor: product.surfaceHex }} data-can-slot={product.cutoutFile}>
          <CanSlot product={product} stage="detail" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <SwirlMark first={product.firstHex} second={product.secondHex} className="h-8 w-8" />
            <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">BERRY FUSE SPARKLING</p>
          </div>
          <h1 className="mt-4">{product.name}</h1>
          <p className="mt-4 text-[16px] leading-[22px] font-medium">{product.descriptor}</p>
          <p className="mt-6 max-w-xl">{product.editorial}</p>
          <p className="mt-4 max-w-xl text-[16px] leading-[22px]">
            Currently in development. Final ingredients and packaging may change before launch.
          </p>
          {commerceEnabled ? (
            <ProductPurchase product={product} />
          ) : (
            <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link href="/#launch" className="btn-ink">
                Notify me at launch
              </Link>
              <Link href={`/build?flavor=${product.slug}`} className="inline-flex min-h-11 items-center font-bold underline">
                Add to my six
              </Link>
            </div>
          )}
        </div>
      </div>

      <section className="mt-16">
        <h2>Other flavors</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((item) => (
            <li key={item.slug} className="min-w-0">
              <Link href={`/flavors/${item.slug}`} className="flex min-h-11 items-end gap-3 p-3 no-underline" style={{ backgroundColor: item.surfaceHex }}>
                <CanSlot product={item} stage="mini" decorative />
                <span className="min-w-0 pb-1 font-bold underline">{item.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
