import { storyCopy } from "@/components/story/copy";
import { principleIcons } from "@/components/story/icons";
import tokens from "@/data/tokens.json";

export function Principles() {
  const { principles } = storyCopy;
  return (
    <section className="bg-[#FFE7BF]">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{principles.eyebrow}</p>
        <h2 className="mt-4 max-w-3xl">{principles.headline}</h2>
        <p className="mt-6 max-w-xl">{principles.support}</p>
        <ul className="mt-14 grid grid-cols-1 gap-x-12 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
          {principles.items.map((item) => {
            const Icon = principleIcons[item.icon];
            return (
              <li key={item.title} className="min-w-0">
                <span
                  className="flex h-16 w-16 items-center justify-center rounded-full"
                  style={{ backgroundColor: tokens.colors[item.accent] }}
                >
                  <Icon />
                </span>
                <h3 className="mt-5 text-[28px] leading-none font-bold tracking-[-0.045em]">{item.title}</h3>
                <p className="mt-4 max-w-md">{item.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
