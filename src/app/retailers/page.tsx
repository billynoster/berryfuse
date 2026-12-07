import Link from "next/link";
import { CampaignHero } from "@/components/campaign-hero";
import { CanSlot } from "@/components/can-slot";
import { PartnerLink } from "@/components/retailers/partner-link";
import { RetailInterest } from "@/components/retailers/retail-interest";
import { InquiryLink, RetailersViewEvent } from "@/components/retailers/tracked-link";
import { SwirlMark } from "@/components/swirl";
import { getProduct } from "@/lib/catalog";
import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.retailers);

const retailersHero = {
  src1920: "/hero/03-motion-1920.webp",
  src2880: "/hero/03-motion-2880.webp",
  alt: "Raspberry and Peach, Cranberry and Orange, and Black Cherry and Raspberry Berry Fuse cans, chilled and beaded with water, floating over cream, pink and gold curves.",
};

/**
 * Portrait source for screens under 1024px. Set when a 1200×1500 plate is approved,
 * e.g. { src: "/hero/retailers-mobile-1200.webp", width: 1200, height: 1500, alt }.
 */
const retailersMobileHero: { src: string; width: number; height: number; alt: string } | null = null;

const heroTrio = ["raspberry-peach", "cranberry-orange", "black-cherry-raspberry"] as const;

const reasons = [
  {
    title: "Real berry juice.",
    body: "We're developing each pairing around the berry on the can.",
    colors: ["#490C32", "#959513"],
  },
  {
    title: "Simple ingredients.",
    body: "Our goal is a short ingredient list, starting with purified sparkling water and thoughtfully selected fruit.",
    colors: ["#383875", "#FFDA00"],
  },
  {
    title: "Easy to spot.",
    body: "Each pairing has its own colors and our signature swirl.",
    colors: ["#C51D38", "#E45178"],
  },
  {
    title: "Tennessee roots.",
    body: "We're starting close to home and getting to know the people behind local shops.",
    colors: ["#AE082D", "#F68200"],
  },
] as const;

const welcomed = [
  "Independent grocers",
  "Cafés",
  "Delis",
  "Convenience stores",
  "Specialty markets",
  "Hospitality",
  "Wellness businesses",
];

const faqs = [
  {
    question: "When will Berry Fuse be available?",
    answer:
      "Berry Fuse is still in development and hasn't launched yet. We don't have a launch date to share. Partners will hear about timing first.",
  },
  {
    question: "Where are you starting?",
    answer:
      "We're starting in Middle Tennessee, close to home. Businesses anywhere in the US are welcome to reach out. It helps us understand where interest is growing.",
  },
  {
    question: "What are pricing and minimums?",
    answer:
      "We haven't set wholesale pricing or minimum orders yet. We'll share details with partners as plans take shape.",
  },
  {
    question: "Can I get samples?",
    answer:
      "Samples will depend on availability once our first batches are ready. Telling us you're interested doesn't schedule a shipment.",
  },
  {
    question: "Can I order mixed cases?",
    answer: "Mixed cases are under consideration. Your flavor picks help us decide what to offer.",
  },
  {
    question: "Does this inquiry commit me to anything?",
    answer: "No. There's no purchase commitment, and submitting doesn't place an order or reserve inventory.",
  },
];

function PartnerBand() {
  return (
    <section aria-labelledby="partner-band-heading" className="relative overflow-hidden bg-ink text-ivory">
      <SwirlMark className="pointer-events-none absolute -right-16 -bottom-20 h-80 w-80 text-ivory/10 sm:h-[28rem] sm:w-[28rem]" />
      <div className="relative mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end">
        <div className="max-w-2xl">
          <h2 id="partner-band-heading">Be one of our first retail partners.</h2>
          <p className="mt-6">
            We&apos;re inviting businesses to help shape our first launch. We&apos;re exploring samples, introductory
            quantities, mixed cases, local delivery, display materials and opportunities to feature participating
            stores. We&apos;ll share details as plans take shape.
          </p>
        </div>
        <div>
          <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">WE&apos;D LOVE TO HEAR FROM</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {welcomed.map((item) => (
              <li key={item} className="rounded-full border-2 border-ivory px-4 py-1 text-[16px] font-medium">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default function RetailersPage() {
  return (
    <>
      <RetailersViewEvent />
      <CampaignHero
        image={retailersHero}
        preload
        narrow={
          retailersMobileHero ? (
            <img
              src={retailersMobileHero.src}
              alt={retailersMobileHero.alt}
              width={retailersMobileHero.width}
              height={retailersMobileHero.height}
              className="aspect-[4/5] w-full object-cover"
            />
          ) : (
            <ul className="grid grid-cols-3 items-end gap-3" aria-label="Three of our six pairings">
              {heroTrio.map((slug) => {
                const product = getProduct(slug);
                if (!product) return null;
                return (
                  <li key={slug} className="min-w-0">
                    <CanSlot product={product} stage="row" />
                  </li>
                );
              })}
            </ul>
          )
        }
      >
        <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">FOR RETAILERS</p>
        <h1 className="mt-4">
          <span className="block">Make room for</span>
          <span className="block">something refreshing.</span>
        </h1>
        <p className="mt-6 text-[18px] leading-7">
          Berry Fuse™ is a sparkling drink brand taking shape in Middle Tennessee. We&apos;re looking for independent
          shops, cafés and markets interested in carrying our first flavors.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <InquiryLink cta="become-partner" className="btn-ink">
            Become a retail partner
          </InquiryLink>
          <Link href="/flavors" className="inline-flex min-h-11 items-center text-[16px] font-bold underline">
            Explore our flavors
          </Link>
        </div>
        <p className="mt-4 text-[16px] leading-[22px]">
          Already a partner?{" "}
          <PartnerLink
            source="retailers"
            signInLabel="Sign in"
            className="inline-flex min-h-11 items-center font-bold underline"
          />
        </p>
      </CampaignHero>

      <section aria-labelledby="cooler-heading" className="bg-[#FFE7BF]">
        <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <h2 id="cooler-heading" className="max-w-md">
            A fresh addition to your cooler.
          </h2>
          <ul className="grid gap-8 sm:grid-cols-2">
            {reasons.map((reason) => (
              <li key={reason.title} className="flex gap-4">
                <SwirlMark first={reason.colors[0]} second={reason.colors[1]} className="h-10 w-10" />
                <p>
                  <strong className="block text-[20px] leading-7">{reason.title}</strong>
                  {reason.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <RetailInterest band={<PartnerBand />} />

      <section aria-labelledby="retail-faq-heading" className="border-t-2 border-ink bg-ivory">
        <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <h2 id="retail-faq-heading">Retail questions</h2>
            <p className="mt-6 max-w-sm">
              Already working with us?{" "}
              <PartnerLink
                source="retailers"
                signInLabel="Sign in to the partner portal"
                className="font-bold underline"
              />
            </p>
          </div>
          <div className="retail-faq">
            {faqs.map((faq) => (
              <details key={faq.question} className="border-b-2 border-ink">
                <summary className="flex min-h-14 items-center gap-4 py-3 text-[20px] leading-7 font-bold">
                  {faq.question}
                </summary>
                <p className="pb-5">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
