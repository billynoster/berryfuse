import Link from "next/link";
import { storyCopy } from "@/components/story/copy";
import { pairingPhoto } from "@/components/story/media";
import { getProduct } from "@/lib/catalog";

export function Pairing() {
  const { pairing } = storyCopy;
  const cans = pairing.cans.map((slug) => getProduct(slug)).filter((product) => product !== undefined);

  return (
    <section className="lg:grid lg:grid-cols-2">
      <div className="flex items-center px-4 py-16 sm:px-6 lg:py-24 lg:pr-12 lg:pl-[max(1.5rem,calc((100vw-1280px)/2+1.5rem))]">
        <div className="min-w-0 max-w-xl">
          <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{pairing.eyebrow}</p>
          <h2 className="mt-4">{pairing.headline}</h2>
          <div className="mt-6 space-y-5">
            {pairing.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <img src="/brand/F1.svg" alt="" width={333} height={302} className="mt-8 h-16 w-auto" />
          <Link href={pairing.href} className="btn-ink mt-8">
            {pairing.cta}
          </Link>
        </div>
      </div>
      <div className="relative min-h-[560px] lg:min-h-full">
        {pairingPhoto ? (
          <img
            src={pairingPhoto.src}
            alt={pairingPhoto.alt}
            width={pairingPhoto.width}
            height={pairingPhoto.height}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <ul className="grid lg:absolute lg:inset-0 lg:h-full lg:grid-rows-3">
            {cans.map((product) => (
              <li
                key={product.slug}
                className="flex h-64 items-end justify-center px-6 pt-4 sm:h-80 lg:h-auto"
                style={{ backgroundColor: product.surfaceHex }}
              >
                {product.cutout ? (
                  <img
                    src={product.cutout.src}
                    alt={`Berry Fuse ${product.name} sparkling can.`}
                    width={product.cutout.width}
                    height={product.cutout.height}
                    className="h-[88%] w-auto max-w-full object-contain"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
