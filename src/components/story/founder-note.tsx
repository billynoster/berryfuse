import { storyCopy } from "@/components/story/copy";
import { founderPortrait, founderSignature, storySlots } from "@/components/story/media";
import { SwirlMark } from "@/components/swirl";

export function FounderNote() {
  const { founder } = storyCopy;
  return (
    <section className="mx-auto grid w-full max-w-[1280px] items-start gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(260px,0.82fr)_minmax(0,1.18fr)] lg:gap-16">
      <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-none" data-founder-slot={storySlots.founder}>
        {founderPortrait ? (
          <img
            src={founderPortrait.src}
            alt={founderPortrait.alt}
            width={founderPortrait.width}
            height={founderPortrait.height}
            className="aspect-[4/5] w-full object-cover"
          />
        ) : (
          <div className="flex aspect-[4/5] flex-col justify-between bg-[#FFE7BF] p-8 sm:p-10">
            <SwirlMark className="h-14 w-14" />
            <div>
              <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{founder.sign[2].toUpperCase()}</p>
              <p className="mt-4 text-[clamp(64px,8vw,104px)] leading-[0.88] font-bold tracking-[-0.045em]">Billy</p>
            </div>
          </div>
        )}
      </div>
      <div className="min-w-0 max-w-[40rem]">
        <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{founder.eyebrow}</p>
        <h2 className="mt-4">{founder.headline}</h2>
        <div className="mt-8 space-y-6">
          {founder.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <div className="mt-12 max-w-xs" data-signature-slot={storySlots.signature}>
          <div className="flex min-h-28 items-end">
            {founderSignature ? (
              <img
                src={founderSignature.src}
                alt=""
                width={founderSignature.width}
                height={founderSignature.height}
                className="h-24 w-auto"
              />
            ) : (
              <p className="sr-only">Space reserved for the handwritten signature of Billy No.</p>
            )}
          </div>
          <div className="h-0.5 w-full bg-ink" aria-hidden="true" />
          <p className="mt-4 font-bold">{founder.sign[0]}</p>
          <p>{founder.sign[1]}</p>
          <p>{founder.sign[2]}</p>
        </div>
      </div>
    </section>
  );
}
