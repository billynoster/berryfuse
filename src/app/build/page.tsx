import type { Metadata } from "next";
import { Suspense } from "react";
import { PackBuilder } from "@/components/pack-builder";
import { PreferenceBuilder } from "@/components/preference-builder";
import { commerceEnabled } from "@/config/features";

export const metadata: Metadata = {
  title: "Build your six",
  description: "Mix, match, and double up. Pick six Berry Fuse cans. This does not place an order.",
};

export default function BuildPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-10 sm:px-6 lg:pt-8 lg:pb-14">
      <Suspense fallback={<p>Loading the flavor picker.</p>}>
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
