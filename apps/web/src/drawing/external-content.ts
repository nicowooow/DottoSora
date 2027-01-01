// Pasa fotos y textos de fuera a algo que se pueda poner en el dibujo.
import type { Rect, Size } from "@dottosora/core";
import { toHex, type PixelCell } from "@dottosora/tools";
import { toPng } from "@utils/capture-screen";

/** Una foto de móvil tiene 4000 px y pesa varios MB: se reduce a esto */
const MAX_SIDE = 2048;
/** Más pesada que esto se vuelve a comprimir aunque quepa (bytes) */
const MAX_WEIGHT = 1_000_000;
/** Los SVG se pasan a imagen: a su tamaño se verían borrosos al acercar */
const SVG_SIDE = 2048;
/** Celdas del lado más largo, si el Pixel Art es infinito */
const PIXEL_SIDE = 64;

async function decode(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const sizeOf = (image: HTMLImageElement): Size => ({
  // Un SVG puede no decir su tamaño
  width: image.naturalWidth || 300,
  height: image.naturalHeight || 300,
});

function toCanvas(image: HTMLImageElement, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Para Canvas y Vectorial. El tamaño es el original, aunque se guarde reducida */
export async function readImage(blob: Blob): Promise<{ src: string } & Size> {
  const image = await decode(blob);
  const size = sizeOf(image);
  const side = Math.max(size.width, size.height);
  const isSvg = blob.type.startsWith("image/svg");
  if (!isSvg && side <= MAX_SIDE && blob.size <= MAX_WEIGHT) {
    return { src: await toDataUrl(blob), ...size };
  }
  const scale = isSvg ? SVG_SIDE / side : Math.min(1, MAX_SIDE / side);
  const { canvas } = toCanvas(image, size.width * scale, size.height * scale);
  return { src: canvas.toDataURL("image/webp", 0.92), ...size };
}

/** Solo una parte de la imagen. crop va de 0 a 1 */
export async function cropBlob(blob: Blob, crop: Rect): Promise<Blob> {
  const image = await decode(blob);
  const { width, height } = sizeOf(image);
  const { canvas } = toCanvas(image, width, height);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(crop.width * width));
  out.height = Math.max(1, Math.round(crop.height * height));
  out.getContext("2d")!.drawImage(canvas, -Math.round(crop.x * width), -Math.round(crop.y * height));
  return toPng(out);
}

/**
 * Para Pixel Art: una celda por píxel, encogida para que quepa en la hoja.
 * cellsWide = con ese ancho exacto, quepa o no
 */
export async function imageToCells(
  blob: Blob,
  sheet: Size | null,
  cellsWide?: number,
): Promise<PixelCell[]> {
  const image = await decode(blob);
  const { width, height } = sizeOf(image);
  const room = sheet ?? { width: PIXEL_SIDE, height: PIXEL_SIDE };
  const scale = cellsWide
    ? cellsWide / width
    : Math.min(1, room.width / width, room.height / height);
  return readCells(toCanvas(image, width * scale, height * scale).ctx);
}

/** El tamaño en que la letra Silkscreen encaja justo en los píxeles */
const PIXEL_FONT = "8px Silkscreen";

export async function textToCells(text: string, color: string): Promise<PixelCell[]> {
  await document.fonts.load(PIXEL_FONT);
  const lines = text.split("\n");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.font = PIXEL_FONT;
  canvas.width = Math.min(1024, Math.max(1, ...lines.map((l) => Math.ceil(ctx.measureText(l).width))));
  canvas.height = Math.min(1024, lines.length * 10);
  ctx.font = PIXEL_FONT; // cambiar el tamaño del canvas la borra
  ctx.textBaseline = "top";
  ctx.fillStyle = color;
  lines.forEach((line, i) => ctx.fillText(line, 0, i * 10));
  return readCells(ctx).map((c) => ({ ...c, color }));
}

/** Cada píxel es una celda. Los casi transparentes quedan vacíos */
function readCells(ctx: CanvasRenderingContext2D): PixelCell[] {
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  const cells: PixelCell[] = [];
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] < 128) continue;
    cells.push({ x: i % width, y: Math.floor(i / width), color: toHex(data, i * 4) });
  }
  return cells;
}
