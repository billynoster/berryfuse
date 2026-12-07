import { storyCopy } from "@/components/story/copy";
import { storySlots, tennesseeEllipse, tennesseePhoto } from "@/components/story/media";

export function TennesseeRoots() {
  const { tennessee } = storyCopy;
  const copy = (
    <div className={tennesseePhoto ? "max-w-xl bg-ivory p-6 sm:p-8" : "max-w-xl"}>
      <h2>
        {tennessee.lines.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </h2>
      <div className="mt-6 space-y-5">
        {tennessee.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </div>
  );

  if (tennesseePhoto) {
    return (
      <section className="relative min-h-[70vh] overflow-hidden bg-ivory" data-tennessee-slot={storySlots.tennessee}>
        <img
          src={tennesseePhoto.src}
          alt={tennesseePhoto.alt}
          width={tennesseePhoto.width}
          height={tennesseePhoto.height}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative mx-auto flex w-full max-w-[1280px] items-center px-4 py-16 sm:px-6 sm:py-24">
          {copy}
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden bg-ivory" data-tennessee-slot={storySlots.tennessee}>
      <div className="relative mx-auto w-full max-w-[1280px] px-4 pt-16 sm:px-6 sm:pt-24">
        <div className="max-w-xl">{copy}</div>
        <img
          src={tennesseeEllipse.src}
          alt={tennesseeEllipse.alt}
          width={tennesseeEllipse.width}
          height={tennesseeEllipse.height}
          className="relative z-10 mx-auto mt-10 w-[min(86%,300px)] sm:mt-12 sm:w-[360px] lg:absolute lg:right-6 lg:bottom-0 lg:mt-0 lg:w-[min(34%,420px)] lg:translate-y-[22%]"
        />
      </div>
      <svg
        viewBox="0 0 1440 480"
        preserveAspectRatio="xMidYMax slice"
        className="relative z-0 -mt-32 block h-52 w-full sm:-mt-40 sm:h-72 lg:mt-0 lg:h-80"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M0 250C260 160 440 320 760 230C1060 150 1240 280 1440 210V480H0Z" fill="#FFC499" />
        <path d="M0 320C300 240 560 390 920 300C1160 240 1300 360 1440 290V480H0Z" fill="#FFB953" />
        <path d="M0 390C340 330 680 460 1020 380C1220 330 1340 420 1440 380V480H0Z" fill="#490C32" />
      </svg>
    </section>
  );
}
