import Link from "next/link";
import { CampaignHero } from "@/components/campaign-hero";
import { FlavorCard } from "@/components/flavor-card";
import { products } from "@/lib/catalog";
import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.flavors);

const flavorsBeach = {
  src1920: "/hero/flavors-beach-1920.webp",
  src2880: "/hero/flavors-beach-2880.webp",
  alt: "Two people on a beach toasting with Blackberry and Lime and Strawberry and Hibiscus cans, beside a cooler holding Blueberry and Lemon, Raspberry and Peach, Cranberry and Orange, and Black Cherry and Raspberry.",
};

export default function FlavorsPage() {
  return (
    <div>
      <CampaignHero image={flavorsBeach}>
        <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">THE LINEUP</p>
        <h1 className="mt-4">Meet the flavors</h1>
        <p className="mt-6">Six sparkling pairings, each with a personality of its own.</p>
      </CampaignHero>
      <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6">
      <p className="max-w-xl text-[16px] leading-[22px]">Descriptions are provisional. Formulation is still underway.</p>
      <ul className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {products.map((product, index) => (
          <li key={product.slug} className="min-w-0">
            <FlavorCard product={product} index={index} showDescriptor />
          </li>
        ))}
      </ul>
      <section className="mt-16 bg-ink px-6 py-12 text-ivory">
        <h2>Which six would you pick?</h2>
        <p className="mt-4 max-w-xl">Mix a selection and help shape what comes first.</p>
        <Link href="/build" className="btn-ivory mt-8">
          Build your six
        </Link>
      </section>
      </div>
    </div>
  );
}
