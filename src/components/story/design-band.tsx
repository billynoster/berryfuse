import { storyCopy } from "@/components/story/copy";
import styles from "@/components/story/story.module.css";
import { SwirlMark } from "@/components/swirl";
import { getProduct, products } from "@/lib/catalog";

export function DesignBand() {
  const { design } = storyCopy;
  const cans = design.cans.map((slug) => getProduct(slug)).filter((product) => product !== undefined);

  return (
    <section className="relative overflow-hidden bg-ink text-ivory">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <SwirlMark className="absolute -left-12 top-8 h-44 w-44 text-ivory opacity-[0.14]" />
        <SwirlMark className="absolute right-[4%] -bottom-16 h-64 w-64 text-ivory opacity-[0.14]" />
      </div>
      <div className="relative mx-auto grid w-full max-w-[1280px] items-center gap-14 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{design.eyebrow}</p>
          <h2 className="mt-4">
            {design.lines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h2>
          <div className="mt-6 max-w-xl space-y-5">
            {design.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <div className="mt-10 h-0.5 w-16 bg-ivory" aria-hidden="true" />
          <p className="mt-8 text-[clamp(40px,5vw,72px)] leading-[0.95] font-bold tracking-[-0.045em]">
            {design.statement.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
        </div>
        <div className="min-w-0">
          <div className={styles.wordmark} role="img" aria-label="Berry Fuse" />
          <SwirlMark className={`${styles.swirl} mt-8 h-24 w-24 text-ivory`} />
          <ul className="mt-8 grid grid-cols-6 gap-2" aria-label="Flavor colors">
            {products.map((product) => (
              <li key={product.slug}>
                <span
                  className="block h-12 sm:h-16"
                  style={{ backgroundColor: product.surfaceHex }}
                  role="img"
                  aria-label={product.name}
                />
              </li>
            ))}
          </ul>
          <ul className="mt-8 flex items-end justify-center gap-4">
            {cans.map((product) => (
              <li key={product.slug} className="flex h-52 items-end justify-center sm:h-64">
                {product.cutout ? (
                  <img
                    src={product.cutout.src}
                    alt={`Berry Fuse ${product.name} sparkling can.`}
                    width={product.cutout.width}
                    height={product.cutout.height}
                    className="can-photo"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
