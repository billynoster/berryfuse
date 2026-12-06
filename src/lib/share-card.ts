import { getProduct } from "@/lib/catalog";

const WIDTH = 1080;
const HEIGHT = 1350;
const INK = "#490C32";
const IVORY = "#FFF6E7";
const FILENAME = "my-berry-fuse-six.png";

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

function downloadBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = FILENAME;
  link.click();
  URL.revokeObjectURL(url);
}

export async function renderSixCard(slots: readonly string[]): Promise<Blob> {
  if (slots.length !== 6) throw new Error("A six is six cans.");
  const products = slots.map((slug) => getProduct(slug));
  if (products.some((product) => !product?.cutout)) throw new Error("A can image is missing.");

  const flavor = fontFamily("--font-barlow", '"Arial Narrow", sans-serif');
  const sans = fontFamily("--font-dm-sans", "sans-serif");
  await Promise.all([
    document.fonts.load(`600 78px ${flavor}`),
    document.fonts.load(`700 28px ${sans}`),
  ]).catch(() => undefined);

  const [logo, swirl, lineup, ...cans] = await Promise.all([
    loadImage("/brand/H2.svg"),
    loadImage("/brand/Swirl.svg"),
    loadImage("/hero/home-lineup-1920.webp"),
    ...products.map((product) => loadImage(product!.cutout!.src)),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create the image.");

  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Upper-left light from the homepage lineup, cropped before the cans and the fruit.
  ctx.drawImage(lineup, 0, 0, 700, 420, 0, 0, WIDTH, 460);
  ctx.fillStyle = "rgba(255, 246, 231, 0.28)";
  ctx.fillRect(0, 0, WIDTH, 460);
  // Blossom corner. The source crop stays above the lineup cans.
  ctx.drawImage(lineup, 1320, 0, 600, 110, WIDTH - 540, 0, 540, 100);

  const logoWidth = 260;
  const logoHeight = logoWidth * imageRatio(logo, 321 / 512);
  const logoY = 188;
  ctx.drawImage(logo, (WIDTH - logoWidth) / 2, logoY, logoWidth, logoHeight);

  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 78px ${flavor}`;
  const titleY = logoY + logoHeight + 62;
  ctx.fillText("My Berry Fuse Six", WIDTH / 2, titleY);

  const top = titleY + 56;
  const cellW = 300;
  const cellH = 320;
  const left = (WIDTH - cellW * 3) / 2;
  cans.forEach((can, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = left + column * cellW;
    const y = top + row * cellH;
    const scale = Math.min((cellW - 48) / can.naturalWidth, (cellH - 28) / can.naturalHeight);
    const dw = can.naturalWidth * scale;
    const dh = can.naturalHeight * scale;
    ctx.save();
    ctx.shadowColor = "rgba(73, 12, 50, 0.2)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(can, x + (cellW - dw) / 2, y + cellH - dh - 6, dw, dh);
    ctx.restore();
  });

  const swirlWidth = 64;
  const swirlHeight = swirlWidth * imageRatio(swirl, 156 / 174);
  ctx.drawImage(swirl, (WIDTH - swirlWidth) / 2, HEIGHT - 148, swirlWidth, swirlHeight);
  ctx.font = `700 28px ${sans}`;
  ctx.fillStyle = INK;
  ctx.fillText("berryfuse.com", WIDTH / 2, HEIGHT - 58);

  return canvasBlob(canvas);
}

export async function downloadSixCard(slots: readonly string[]): Promise<void> {
  downloadBlob(await renderSixCard(slots));
}

export async function shareSixCard(slots: readonly string[]): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await renderSixCard(slots);
  const file = new File([blob], FILENAME, { type: "image/png" });
  if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "My Berry Fuse Six" });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  downloadBlob(blob);
  return "downloaded";
}
