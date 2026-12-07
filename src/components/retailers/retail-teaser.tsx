import { TrackedLink } from "@/components/retailers/tracked-link";
import { SwirlMark } from "@/components/swirl";

/** Homepage block above the footer. */
export function RetailTeaser() {
  return (
    <section aria-labelledby="retail-teaser-heading" className="bg-ivory">
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-8 px-4 py-16 sm:px-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-12">
        <SwirlMark first="#490C32" second="#E45178" className="h-20 w-20 sm:h-24 sm:w-24" />
        <div className="max-w-2xl">
          <h2 id="retail-teaser-heading">Want Berry Fuse in your cooler?</h2>
          <p className="mt-6">
            We&apos;re looking for independent retailers to help introduce Berry Fuse to Middle Tennessee and beyond.
          </p>
          <TrackedLink
            href="/retailers"
            cta="home-block"
            source="home"
            className="mt-6 inline-flex min-h-11 items-center font-bold underline"
          >
            Explore retail partnerships <span aria-hidden="true">&nbsp;→</span>
          </TrackedLink>
        </div>
      </div>
    </section>
  );
}
