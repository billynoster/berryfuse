"use client";

import { useId } from "react";
import { SWIRL_PATH, SWIRL_VIEWBOX } from "@/components/swirl-path";

type SwirlMarkProps = {
  className?: string;
  first?: string;
  second?: string;
};

function wedge(cx: number, cy: number, radius: number, start: number, end: number): string {
  const x1 = cx + radius * Math.cos(start);
  const y1 = cy + radius * Math.sin(start);
  const x2 = cx + radius * Math.cos(end);
  const y2 = cy + radius * Math.sin(end);
  return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;
}

/** Upright five-drop swirl. Two tones split 3 + 2, alternating around the mark. */
export function SwirlMark({ className = "h-8 w-8", first, second }: SwirlMarkProps) {
  const maskId = useId().replace(/:/g, "");
  const twoTone = Boolean(first && second);

  return (
    <svg
      viewBox={SWIRL_VIEWBOX}
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      {twoTone ? (
        <>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="-20" y="-20" width="220" height="200">
            <path fill="white" fillRule="evenodd" d={SWIRL_PATH} />
          </mask>
          <g mask={`url(#${maskId})`}>
            {Array.from({ length: 5 }, (_, index) => {
              const start = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
              const end = start + (2 * Math.PI) / 5;
              const fill = index % 2 === 0 ? first : second;
              return <path key={index} d={wedge(86, 78, 180, start, end)} fill={fill} />;
            })}
          </g>
        </>
      ) : (
        <path fill="currentColor" fillRule="evenodd" d={SWIRL_PATH} />
      )}
    </svg>
  );
}
