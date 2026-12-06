import { Suspense } from "react";
import { BuildIntro } from "@/components/build-intro";
import { PackBuilder } from "@/components/pack-builder";
import { PreferenceBuilder } from "@/components/preference-builder";
import { commerceEnabled } from "@/config/features";
import { pageMetadata, publicPages } from "@/lib/seo";

export const metadata = pageMetadata(publicPages.build);

export default function BuildPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-10 sm:px-6 lg:pt-8 lg:pb-14">
      <Suspense fallback={commerceEnabled ? <p>Loading the flavor picker.</p> : <BuildIntro />}>
        {commerceEnabled ? (
          <>
            <h1>Build your six</h1>
            <p className="mt-6 max-w-xl">Pick six cans, mix your favorites and help shape our first lineup.</p>
            <p className="mt-3 max-w-xl">Repeats are welcome. This does not place an order or reserve a product.</p>
            <PackBuilder />
          </>
        ) : (
          <PreferenceBuilder />
        )}
      </Suspense>
    </div>
  );
}
