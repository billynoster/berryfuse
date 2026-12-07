import type { ReactNode } from "react";

type IconProps = {
  className?: string;
};

const frame = "h-9 w-9";

function Frame({ className = frame, children }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function BerryIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="24" cy="36" r="11" fill="currentColor" />
      <circle cx="40" cy="34" r="11" fill="currentColor" />
      <circle cx="32" cy="46" r="11" fill="currentColor" />
      <path
        d="M33 22c1.2-6 7-9 13-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M36 20c6 2 9 8 7 13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </Frame>
  );
}

export function LeafIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M14 46c10-20 22-30 40-34-2 18-10 32-24 38-8 3-14 1-16-4zm8-2c6-4 12-14 16-24-6 8-12 16-16 24z"
      />
    </Frame>
  );
}

export function SealIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M32 10a22 22 0 1 0 0 44 22 22 0 0 0 0-44zm0 6a16 16 0 1 1 0 32 16 16 0 0 1 0-32z"
      />
      <path fill="currentColor" d="M32 20l3.2 8.2 8.8.5-6.8 5.4 2.2 8.6L32 37.6 24.6 42.7l2.2-8.6-6.8-5.4 8.8-.5z" />
    </Frame>
  );
}

export function WaterIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path fill="currentColor" d="M28 10c8 12 16 20 16 30a16 16 0 1 1-32 0c0-10 8-18 16-30z" />
      <circle cx="50" cy="16" r="4" fill="currentColor" />
      <circle cx="56" cy="26" r="2.5" fill="currentColor" />
    </Frame>
  );
}

export function CitrusIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="32" cy="34" r="16" fill="currentColor" />
      <path d="M32 18v32M16 34h32" stroke="#FFF6E7" strokeWidth="2.4" />
    </Frame>
  );
}

export function HillsIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="46" cy="16" r="5" fill="currentColor" />
      <path
        fill="currentColor"
        d="M6 42c6-10 12-12 18-6s12 8 18 0 12-10 18-2c2 3 4 8 4 8H6z"
      />
      <path fill="currentColor" d="M8 54c7-8 14-9 20-2s14 8 22-1 12-8 16-2v8H8z" />
    </Frame>
  );
}

export const principleIcons = {
  berry: BerryIcon,
  leaf: LeafIcon,
  seal: SealIcon,
  water: WaterIcon,
  citrus: CitrusIcon,
  hills: HillsIcon,
} as const;
