import type { ReactNode } from "react";

export type CampaignHeroImage = {
  src1920: string;
  src2880: string;
  alt: string;
};

type CampaignHeroProps = {
  image: CampaignHeroImage;
  /** Preload this plate only. Homepage orchard uses this. */
  preload?: boolean;
  children: ReactNode;
  /** Shown under the copy on small screens instead of the campaign photo. */
  narrow?: ReactNode;
};

const srcSetFor = (image: CampaignHeroImage) => `${image.src1920} 1920w, ${image.src2880} 2880w`;

export function CampaignHero({ image, preload = false, children, narrow }: CampaignHeroProps) {
  const srcSet = srcSetFor(image);
  return (
    <>
      {preload ? (
        <link
          rel="preload"
          as="image"
          href={image.src1920}
          imageSrcSet={srcSet}
          imageSizes="100vw"
          media="(min-width: 1024px)"
        />
      ) : null}
      <section className="lg:relative lg:aspect-video">
        <img
          src={image.src1920}
          srcSet={srcSet}
          sizes="100vw"
          width={1920}
          height={1080}
          alt={image.alt}
          fetchPriority={preload ? "high" : "auto"}
          decoding={preload ? "sync" : "async"}
          className="absolute inset-0 hidden h-full w-full object-cover lg:block"
        />
        <div className="relative mx-auto flex w-full max-w-[1280px] items-center px-4 py-10 sm:px-6 lg:absolute lg:inset-0 lg:mx-0 lg:h-full lg:w-full lg:max-w-none lg:px-0 lg:pt-0 lg:pb-16">
          <div className="hero-copy min-w-0">{children}</div>
        </div>
        {narrow ? (
          <div className="mx-auto w-full max-w-[1280px] px-4 pb-10 sm:px-6 lg:hidden">{narrow}</div>
        ) : (
          <img
            src={image.src1920}
            srcSet={srcSet}
            sizes="100vw"
            width={1920}
            height={1080}
            alt={image.alt}
            className="aspect-video w-full object-cover lg:hidden"
          />
        )}
      </section>
    </>
  );
}
