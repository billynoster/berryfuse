type CanOutlineProps = {
  className?: string;
};

/** Empty-slot silhouette. Stroke only, in the current text color. */
export function CanOutline({ className }: CanOutlineProps) {
  return (
    <svg viewBox="0 0 64 144" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="32" cy="16" rx="18" ry="7" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path
        d="M14 16v104c0 12 8 16 18 16s18-4 18-16V16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <path d="M14 26c5 6 11 8 18 8s13-2 18-8" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
