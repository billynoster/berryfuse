import { getProduct } from "@/lib/catalog";
import { cardTitle, shareCells, SHARE_SIZES, type ShareSize } from "@/lib/pick-share";

const INK = "#490C32";
const IVORY = "#FFF6E7";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

function imageRatio(image: HTMLImageElement, fallback: number): number {
  if (image.naturalWidth > 0 && image.naturalHeight > 0) return image.naturalHeight / image.naturalWidth;
  return fallback;
}

function fontFamily(variable: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value || fallback;
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not create the image."));
    }, "image/png");
  });
}

function fileName(size: ShareSize): string {
  if (size === "story") return "berry-fuse-picks-story.png";
  if (size === "wide") return "berry-fuse-picks-wide.png";
  return "berry-fuse-picks.png";
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export async function renderPicksCard(slots: readonly string[], size: ShareSize = "portrait"): Promise<Blob> {
  if (slots.length < 1 || slots.length > 6) throw new Error("A share image needs 1 to 6 cans.");
  const products = slots.map((slug) => getProduct(slug));
  if (products.some((product) => !product?.cutout)) throw new Error("A can image is missing.");

  const { width, height } = SHARE_SIZES[size];
  const flavor = fontFamily("--font-barlow", '"Arial Narrow", sans-serif');
  const sans = fontFamily("--font-dm-sans", "sans-serif");
  const titleSize = size === "wide" ? 64 : 72;
  const footerSize = size === "wide" ? 48 : 56;
  await Promise.all([
    document.fonts.load(`600 ${titleSize}px ${flavor}`),
    document.fonts.load(`700 ${footerSize}px ${sans}`),
  ]).catch(() => undefined);

  const [logo, swirl, ...cans] = await Promise.all([
    loadImage("/brand/H2.svg"),
    loadImage("/brand/Swirl.svg"),
    ...products.map((product) => loadImage(product!.cutout!.src)),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create the image.");

  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, width, height);

  const logoWidth = size === "wide" ? 220 : 240;
  const logoHeight = logoWidth * imageRatio(logo, 321 / 512);
  const logoY = size === "wide" ? 48 : 72;
  ctx.drawImage(logo, (width - logoWidth) / 2, logoY, logoWidth, logoHeight);

  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${titleSize}px ${flavor}`;
  const titleY = logoY + logoHeight + (size === "wide" ? 48 : 64);
  ctx.fillText(cardTitle(slots.length), width / 2, titleY);

  const lineGap = Math.round(footerSize * 1.35);
  const swirlWidth = size === "wide" ? 56 : 72;
  const handleY = height - 40 - footerSize / 2;
  const siteY = handleY - lineGap;
  const taglineY = siteY - lineGap;
  const swirlHeight = swirlWidth * imageRatio(swirl, 156 / 174);
  const swirlY = taglineY - footerSize / 2 - swirlHeight - 20;
  const footer = height - swirlY + 12;
  const top = titleY + (size === "wide" ? 36 : 48);
  const margin = size === "wide" ? 72 : 48;
  const cells = shareCells(slots.length, {
    x: margin,
    y: top,
    width: width - margin * 2,
    height: height - top - footer,
  });
  cans.forEach((can, index) => {
    const cell = cells[index];
    if (!cell) return;
    const scale = Math.min((cell.width - 24) / can.naturalWidth, (cell.height - 16) / can.naturalHeight);
    const dw = can.naturalWidth * scale;
    const dh = can.naturalHeight * scale;
    ctx.save();
    ctx.shadowColor = "rgba(73, 12, 50, 0.2)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(can, cell.x + (cell.width - dw) / 2, cell.y + cell.height - dh, dw, dh);
    ctx.restore();
  });

  ctx.drawImage(swirl, (width - swirlWidth) / 2, swirlY, swirlWidth, swirlHeight);
  ctx.font = `700 ${footerSize}px ${sans}`;
  ctx.fillStyle = INK;
  ctx.fillText("Where flavors fuse.", width / 2, taglineY);
  ctx.fillText("berryfuse.com", width / 2, siteY);
  ctx.fillText("@DrinkBerryFuse", width / 2, handleY);

  return canvasBlob(canvas);
}

export async function downloadPicksCard(slots: readonly string[], size: ShareSize = "portrait"): Promise<void> {
  downloadBlob(await renderPicksCard(slots, size), fileName(size));
}
