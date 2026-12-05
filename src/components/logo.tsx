type LogoProps = {
  className?: string;
};

/** Approved stacked H2. Do not retype the wordmark or swap in F1, S5, or F5. */
export function Logo({ className = "w-[72px] sm:w-[112px]" }: LogoProps) {
  return (
    <img
      src="/brand/H2.svg"
      alt="Berry Fuse"
      width={512}
      height={321}
      className={`h-auto ${className}`}
    />
  );
}
