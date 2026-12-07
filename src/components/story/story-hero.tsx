import { storyCopy } from "@/components/story/copy";
import { storyHero } from "@/components/story/media";
import styles from "@/components/story/story.module.css";

const srcSet = `${storyHero.src1920} 1920w, ${storyHero.src2880} 2880w`;

export function StoryHero() {
  return (
    <section className="bg-ivory lg:grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <link rel="preload" as="image" href={storyHero.src1920} imageSrcSet={srcSet} imageSizes="(min-width: 1024px) 58vw, 100vw" />
      <div className="flex items-center px-4 py-12 sm:px-6 lg:py-16 lg:pr-12 lg:pl-[max(1.5rem,calc((100vw-1280px)/2+1.5rem))]">
        <div className={`${styles.rise} min-w-0 max-w-xl`}>
          <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{storyCopy.hero.eyebrow}</p>
          <h1 className="mt-4 text-[clamp(48px,4.6vw,72px)]">
            {storyCopy.hero.lines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <div className="mt-6 space-y-4 text-[18px] leading-7">
            {storyCopy.hero.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>
      </div>
      <div className="relative aspect-[4/5] sm:aspect-[3/2] lg:aspect-auto lg:min-h-full">
        <img
          src={storyHero.src1920}
          srcSet={srcSet}
          sizes="(min-width: 1024px) 58vw, 100vw"
          width={storyHero.width}
          height={storyHero.height}
          alt={storyHero.alt}
          fetchPriority="high"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-cover object-[84%_center]"
        />
      </div>
    </section>
  );
}
