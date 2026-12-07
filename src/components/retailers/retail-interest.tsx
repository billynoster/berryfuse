"use client";

import { useState, type ReactNode } from "react";
import { FlavorPicker } from "@/components/retailers/flavor-picker";
import { InquiryForm } from "@/components/retailers/inquiry-form";
import { InquiryLink } from "@/components/retailers/tracked-link";

/**
 * "What would you stock?", the partner band and the inquiry form share one selection.
 * It lives only in this component and never touches consumer picks storage.
 */
export function RetailInterest({ band }: { band: ReactNode }) {
  const [selection, setSelection] = useState<string[]>([]);

  return (
    <>
      <section aria-labelledby="stock-heading" className="bg-ivory">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <h2 id="stock-heading">What would you stock?</h2>
            <p className="mt-6">
              We&apos;re exploring six pairings. Pick as many as you like. Your choices help us decide which flavors to
              make first.
            </p>
          </div>
          <div className="mt-8">
            <FlavorPicker variant="cans" idPrefix="stock" selection={selection} onChange={setSelection} />
          </div>
          <InquiryLink cta="share-interest" className="btn-ink mt-8">
            Share your retail interest
          </InquiryLink>
        </div>
      </section>

      {band}

      <section id="inquiry" aria-labelledby="inquiry-heading" className="bg-ivory">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <h2 id="inquiry-heading" tabIndex={-1} className="outline-none">
              Let&apos;s get Berry Fuse in your cooler.
            </h2>
            <p className="mt-6">
              Tell us about your business and what you&apos;d like to see on your shelves. There&apos;s no purchase
              commitment.
            </p>
          </div>
          <InquiryForm selection={selection} onSelectionChange={setSelection} />
        </div>
      </section>
    </>
  );
}
