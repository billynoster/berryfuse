import { packSize, slugs } from "@/lib/catalog";

/** Personalized mix links use this host, as printed on the share card. */
export const MIX_ORIGIN = "https://www.berryfuse.com";

export const SHARE_TEXT = [
  "I've picked my Berry Fuse favorites!",
  "Which flavors would you choose?",
  "Build yours at berryfuse.com/build",
  "#BerryFuse #DrinkBerryFuse",
].join("\n");

export type ShareSize = "portrait" | "story" | "wide";

export const SHARE_SIZES = {
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  wide: { width: 1920, height: 1080 },
} as const;

export type ShareBox = { x: number; y: number; width: number; height: number };

/** Flavor numbers are 1–6 in catalog order. Invalid mixes are ignored. */
export function parseMix(raw: string | null, catalog: readonly string[] = slugs, size = packSize): string[] | null {
  if (!raw) return null;
  const parts = raw.split(",").map((part) => part.trim());
  if (parts.length < 1 || parts.length > size) return null;
  const order: string[] = [];
  for (const part of parts) {
    if (!/^[1-9]$/.test(part)) return null;
    const index = Number(part) - 1;
    const slug = catalog[index];
    if (!slug || index >= catalog.length) return null;
    order.push(slug);
  }
  return order;
}

export function formatMix(order: readonly string[], catalog: readonly string[] = slugs): string {
  return order
    .map((slug) => {
      const index = catalog.indexOf(slug);
      if (index < 0) throw new Error(`Unknown flavor: ${slug}`);
      return String(index + 1);
    })
    .join(",");
}

export function mixUrl(order: readonly string[], catalog: readonly string[] = slugs): string {
  return `${MIX_ORIGIN}/build?mix=${formatMix(order, catalog)}`;
}

export function shareMessage(url: string): string {
  return `${SHARE_TEXT}\n${url}`;
}

export function cardTitle(total: number): string {
  if (total === 1) return "My Berry Fuse Favorite";
  if (total >= 6) return "My Berry Fuse Six";
  return "My Berry Fuse Picks";
}

export function shareCells(count: number, box: ShareBox): ShareBox[] {
  if (count < 1 || count > 6) throw new Error("A share image needs 1 to 6 cans.");
  if (count === 5) {
    const rowHeight = box.height / 2;
    const topWidth = box.width / 3;
    const bottomWidth = box.width / 2;
    const bottomLeft = box.x + (box.width - bottomWidth * 2) / 2;
    return [
      ...[0, 1, 2].map((column) => ({
        x: box.x + column * topWidth,
        y: box.y,
        width: topWidth,
        height: rowHeight,
      })),
      ...[0, 1].map((column) => ({
        x: bottomLeft + column * bottomWidth,
        y: box.y + rowHeight,
        width: bottomWidth,
        height: rowHeight,
      })),
    ];
  }
  const columns = count === 1 ? 1 : count === 2 || count === 4 ? 2 : 3;
  const rows = count === 4 || count === 6 ? 2 : 1;
  const cellWidth = box.width / columns;
  const cellHeight = box.height / rows;
  return Array.from({ length: count }, (_, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return {
      x: box.x + column * cellWidth,
      y: box.y + row * cellHeight,
      width: cellWidth,
      height: cellHeight,
    };
  });
}
