type LogoProps = {
  className?: string;
  /** Header only. Superscript TM on the stacked wordmark. */
  tm?: boolean;
};

/** Approved stacked H2. Do not retype the wordmark or swap in F1, S5, or F5. */
export function Logo({ className = "w-[72px] sm:w-[112px]", tm = false }: LogoProps) {
  return (
    <img
      src={tm ? "/brand/H2-tm.svg" : "/brand/H2.svg"}
      alt="Berry Fuse"
      width={tm ? 659 : 512}
      height={321}
      className={tm ? className : `h-auto ${className}`}
    />
  );
}
