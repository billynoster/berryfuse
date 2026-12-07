import { ClosingInvitation } from "@/components/story/closing";
import { DesignBand } from "@/components/story/design-band";
import { FounderNote } from "@/components/story/founder-note";
import { Pairing } from "@/components/story/pairing";
import { Principles } from "@/components/story/principles";
import { StoryHero } from "@/components/story/story-hero";
import { TennesseeRoots } from "@/components/story/tennessee";
import { pageMetadata, publicPages } from "@/lib/seo";

/**
 * Five-minute freshness. A static page otherwise sends s-maxage=31536000,
 * so a replaced story document can sit on the CDN for a year.
 */
export const revalidate = 300;

export const metadata = pageMetadata(publicPages.story);

export default function StoryPage() {
  return (
    <>
      <StoryHero />
      <FounderNote />
      <Principles />
      <Pairing />
      <DesignBand />
      <TennesseeRoots />
      <ClosingInvitation />
    </>
  );
}
