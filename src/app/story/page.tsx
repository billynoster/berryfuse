import Link from "next/link";
import { CampaignHero } from "@/components/campaign-hero";
import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.story);

const motion = {
  src1920: "/hero/03-motion-1920.webp",
  src2880: "/hero/03-motion-2880.webp",
  alt: "Three Berry Fuse cans floating in front of pink and gold shapes: Raspberry and Peach, Cranberry and Orange, and Black Cherry and Raspberry.",
};

export default function StoryPage() {
  return (
    <>
      <CampaignHero image={motion}>
        <h1>It starts with a berry.</h1>
        <p className="mt-6">
          <span className="inline-block">Born in Tennessee.</span>{" "}
          <span className="inline-block">Made with purpose.</span>
        </p>
      </CampaignHero>
      <div className="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-6">
        <p>
          What happens when blackberry meets lime? Or strawberry meets hibiscus? Berry Fuse began with a simple
          curiosity about unexpected flavor combinations and a love of refreshing drinks.
        </p>
        <p className="mt-4">
          Each pairing brings two flavors together, with a little sparkle and a whole lot of personality. The six
          pairings are still in development. Final ingredients and packaging may change before launch.
        </p>
        <Link href="/flavors" className="mt-8 inline-flex min-h-11 items-center font-bold underline">
          Meet the flavors
        </Link>
      </div>
    </>
  );
}
