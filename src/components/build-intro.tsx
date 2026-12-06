import type { Ref } from "react";

type BuildIntroProps = {
  headingRef?: Ref<HTMLHeadingElement>;
};

/** Shared intro so the static build page and the picker use one h1. */
export function BuildIntro({ headingRef }: BuildIntroProps) {
  return (
    <header className="build-intro">
      <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">MAKE IT YOURS</p>
      <h1 ref={headingRef} tabIndex={-1} className="mt-2 outline-none">
        Build your six
      </h1>
      <p className="mt-3 max-w-xl">Pick a favorite, mix and match, or try one of each. Choose up to six cans.</p>
    </header>
  );
}
