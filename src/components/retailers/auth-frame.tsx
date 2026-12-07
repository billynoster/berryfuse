import type { ReactNode } from "react";
import { SwirlMark } from "@/components/swirl";

/** Quiet editorial frame for sign-in, callback and invitation pages. */
export function AuthFrame({
  eyebrow = "RETAIL PARTNERS",
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="max-w-xl">
        <p className="text-[14px] leading-5 font-bold tracking-[0.18em]">{eyebrow}</p>
        <h1 className="mt-4 text-[clamp(44px,5vw,72px)]">{title}</h1>
        {children}
      </div>
      <SwirlMark first="#490C32" second="#E45178" className="hidden h-48 w-48 lg:block" />
    </section>
  );
}
