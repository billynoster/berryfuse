export type StoryPhoto = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

/**
 * Interim hero is the sunlit lineup plate. Swap these for a dedicated
 * Our Story photograph (desktop 2880×1620, mobile 1200×1500) when it exists.
 */
export const storyHero = {
  src1920: "/hero/home-lineup-1920.webp",
  src2880: "/hero/home-lineup-2880.webp",
  width: 2880,
  height: 1620,
  alt: "Six chilled Berry Fuse cans with fruit at their feet under a flowering branch: Blackberry and Lime, Strawberry and Hibiscus, Blueberry and Lemon, Raspberry and Peach, Cranberry and Orange, and Black Cherry and Raspberry.",
} as const;

/** Drop-in paths. Set the photo when the file is in public/. Layout stays put. */
export const storySlots = {
  founder: "/story/founder.webp",
  pairing: "/story/fruit-pairing.webp",
  tennessee: "/story/tennessee.webp",
  signature: "/story/founder-signature.svg",
} as const;

/** 1600×2000 portrait. Null until Billy supplies a photograph. Do not invent one. */
export const founderPortrait: StoryPhoto | null = null;

/** 1600×2000 fruit pairing still. Null uses the three pairing cans. */
export const pairingPhoto: StoryPhoto | null = null;

/** 2880×1620 Middle Tennessee landscape. Null keeps the illustrated field. */
export const tennesseePhoto: StoryPhoto | null = null;

/**
 * Oval picnic scene for the Tennessee hills, including the plum and orange
 * berry leaves. The black frame is already transparent. Not a claim about a farm.
 */
export const tennesseeEllipse = {
  src: "/story/tennessee-ellipse.webp",
  width: 791,
  height: 530,
  alt: "Six Berry Fuse cans in an open picnic cooler on a checkered blanket, with a basket of berries, at sunset among rolling hills, a red barn, and an oak tree, with plum and orange berry leaves.",
} as const;

/** Transparent handwritten signature. Null keeps the reserved rule. */
export const founderSignature: { src: string; width: number; height: number } | null = null;
