import type { Metadata } from "next";
import Link from "next/link";
import { CampaignHero } from "@/components/campaign-hero";
import { CanSlot } from "@/components/can-slot";
import { FlavorCard } from "@/components/flavor-card";
import { HonestForm } from "@/components/honest-form";
import { SwirlMark } from "@/components/swirl";
import { getProduct, products } from "@/lib/catalog";

export const metadata: Metadata = {
  title: { absolute: "Berry Fuse" },
  description: "Six sparkling flavor pairings. One refreshingly simple idea. Coming soon from Berry Fuse.",
};

const orchard = {
  src1920: "/hero/02-orchard-1920.webp",
  src2880: "/hero/02-orchard-2880.webp",
  alt: "Three chilled Berry Fuse cans with fruit at their feet: Blackberry and Lime with blackberries and lime, Strawberry and Hibiscus with strawberries and a hibiscus flower, and Blueberry and Lemon with blueberries and lemon.",
};

const orchardTrio = ["blackberry-lime", "strawberry-hibiscus", "blueberry-lemon"] as const;

function HeroCopy() {
  return (
    <>
      <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">COMING SOON</p>
      <h1 className="mt-4">Where flavors fuse.</h1>
      <p className="mt-6 text-[18px] leading-7">
        Six sparkling flavor pairings.
        <span className="mt-2 block">One refreshingly simple idea.</span>
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/flavors" className="btn-ink">
          Explore flavors
        </Link>
        <Link href="/#launch" className="inline-flex min-h-11 items-center text-[16px] font-bold underline">
          Notify me at launch
        </Link>
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <CampaignHero
        image={orchard}
        preload
        narrow={
          <ul className="grid grid-cols-3 items-end gap-3">
            {orchardTrio.map((slug) => {
              const product = getProduct(slug);
              if (!product) return null;
              return (
                <li key={slug} className="min-w-0">
                  <CanSlot product={product} stage="row" />
                </li>
              );
            })}
          </ul>
        }
      >
        <HeroCopy />
      </CampaignHero>

      <section className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6">
        <h2>Meet the flavors</h2>
        <p className="mt-4 max-w-xl">Six pairings. Which one catches your eye?</p>
        <ul className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {products.map((product, index) => (
            <li key={product.slug} className="min-w-0">
              <FlavorCard product={product} index={index} />
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-ink text-ivory">
        <div className="mx-auto grid w-full max-w-[1280px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div className="min-w-0">
            <h2>Which six would you pick?</h2>
            <p className="mt-6 max-w-xl">
              Mix your favorites, try something unexpected or choose one of each. Help us decide which flavors to
              bring to life first.
            </p>
            <Link href="/build" className="btn-ivory mt-8">
              Build your six
            </Link>
          </div>
          <ul className="grid min-w-0 grid-cols-3 items-end gap-3 sm:grid-cols-6">
            {products.map((product) => (
              <li key={product.slug} className="min-w-0">
                <CanSlot product={product} stage="row" />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2>It starts with a berry.</h2>
          <p className="mt-6">
            What happens when blackberry meets lime? Or strawberry meets hibiscus? Berry Fuse began with a simple
            curiosity about unexpected flavor combinations and a love of refreshing drinks.
          </p>
          <p className="mt-4">
            Each pairing brings two flavors together, with a little sparkle and a whole lot of personality.
          </p>
          <Link href="/story" className="mt-8 inline-flex min-h-11 items-center font-bold underline">
            Our story
          </Link>
        </div>
      </section>

      <section id="launch" className="bg-ink text-ivory">
        <div className="mx-auto grid w-full max-w-[1280px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <SwirlMark className="h-12 w-12" />
            <h2 className="mt-6">Be first to get a taste.</h2>
            <p className="mt-6 max-w-xl">
              Join the Berry Fuse launch list and be among the first to know when our sparkling drinks are available.
            </p>
            <HonestForm intent="launch" tone="ivory" />
          </div>
        </div>
      </section>
    </>
  );
}
