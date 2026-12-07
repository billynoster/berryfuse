import Link from "next/link";
import { storyCopy } from "@/components/story/copy";
import styles from "@/components/story/story.module.css";
import { SwirlMark } from "@/components/swirl";
import { products } from "@/lib/catalog";

export function ClosingInvitation() {
  const { closing } = storyCopy;
  return (
    <>
      <section className="mx-auto w-full max-w-[1280px] px-4 py-16 text-center sm:px-6 sm:py-24">
        <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{closing.eyebrow}</p>
        <h2 className="mt-4">{closing.headline}</h2>
        <div className="mx-auto mt-6 max-w-xl space-y-5">
          {closing.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <Link href={closing.primary.href} className="btn-ink">
            {closing.primary.label}
          </Link>
          <Link href={closing.secondary.href} className="inline-flex min-h-11 items-center text-[16px] font-bold underline">
            {closing.secondary.label}
          </Link>
        </div>
        <ul className="mt-14 grid grid-cols-3 items-end gap-3 sm:grid-cols-6">
          {products.map((product) => (
            <li key={product.slug} className={`${styles.can} flex min-w-0 items-end justify-center`}>
              {product.cutout ? (
                <img
                  src={product.cutout.src}
                  alt={`Berry Fuse ${product.name} sparkling can.`}
                  width={product.cutout.width}
                  height={product.cutout.height}
                  className="h-40 w-auto max-w-full object-contain sm:h-52 lg:h-64"
                />
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mt-16 text-[clamp(40px,6vw,80px)] leading-[0.95] font-bold tracking-[-0.045em]">
          {closing.statement}
        </p>
      </section>
      <ul aria-hidden="true" className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-4 pt-2 pb-10 sm:px-6">
        {products.map((product) => (
          <li key={product.slug}>
            <SwirlMark first={product.firstHex} second={product.secondHex} className="h-8 w-8 sm:h-12 sm:w-12" />
          </li>
        ))}
      </ul>
    </>
  );
}
