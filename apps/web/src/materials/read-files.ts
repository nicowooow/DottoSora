// De un archivo (o blob) a puntas de pincel, imágenes y fuentes.
import { readAbr, readPsd } from "@dottosora/canvas";

/** Una punta mayor no se nota y pesa: se reduce a esto */
const TIP_SIDE = 512;

const extension = (file: File) => /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase() ?? "";
export const baseName = (file: File) => file.name.replace(/\.[^.]+$/, "");

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );

/** Reducida si algún lado pasa de maxSide */
export async function toCanvas(blob: Blob, maxSide = 2048): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // Un SVG puede no decir su tamaño
    const width = image.naturalWidth || 300, height = image.naturalHeight || 300;
    const isSvg = blob.type.startsWith("image/svg");
    const fit = maxSide / Math.max(width, height);
    const scale = isSvg ? fit : Math.min(1, fit);
    const canvas = newCanvas(width * scale, height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  if (!["psd", "psb"].includes(extension(file))) return toCanvas(file);
  const psd = readPsd(await file.arrayBuffer());
  if (!psd) throw new Error("psd");
  const canvas = newCanvas(psd.width, psd.height);
  canvas.getContext("2d")!.putImageData(new ImageData(psd.rgba, psd.width, psd.height), 0, 0);
  return canvas;
}

/** Imagen para poner en los dibujos. Un .psd se guarda ya unido */
export async function readImageFile(file: File): Promise<Blob> {
  if (!["psd", "psb"].includes(extension(file))) {
    await toCanvas(file, 16); // falla si no es una imagen
    return file;
  }
  return toPng(await fileToCanvas(file));
}

export type ReadBrush = { name: string; image: Blob; spacing: number };

/** Los pinceles de un archivo: un .abr puede traer muchos */
export async function readBrushFile(file: File): Promise<ReadBrush[]> {
  if (extension(file) !== "abr") {
    const image = await toTip(await fileToCanvas(file));
    return image ? [{ name: baseName(file), image, spacing: 0.15 }] : [];
  }
  const brushes: ReadBrush[] = [];
  const tips = readAbr(await file.arrayBuffer());
  for (const [i, { name, width, height, alpha, spacing }] of tips.entries()) {
    const canvas = newCanvas(width, height);
    const data = new ImageData(width, height);
    alpha.forEach((a, p) => (data.data[p * 4 + 3] = a));
    canvas.getContext("2d")!.putImageData(data, 0, 0);
    const image = await toPng(shrink(canvas));
    brushes.push({
      name: name || `${baseName(file)} ${i + 1}`,
      image,
      // Photoshop admite más de 1000 %; aquí de 2 % a 300 %
      spacing: Math.min(3, Math.max(0.02, spacing ?? 0.15)),
    });
  }
  return brushes;
}

function shrink(canvas: HTMLCanvasElement) {
  const scale = TIP_SIDE / Math.max(canvas.width, canvas.height);
  if (scale >= 1) return canvas;
  const out = newCanvas(canvas.width * scale, canvas.height * scale);
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  return out;
}

/**
 * Imagen → punta. Con transparencia, pinta lo que se ve. Sin ella, lo que se
 * distingue del fondo: lo oscuro sobre claro, o al revés. null = está vacía
 */
async function toTip(source: HTMLCanvasElement): Promise<Blob | null> {
  const { width, height } = source;
  const ctx = source.getContext("2d")!;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const light = (i: number) => (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  let opaque = true;
  for (let i = 3; i < data.length && opaque; i += 4) opaque = data[i] > 250;
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];
  const darkBack = corners.reduce((sum, p) => sum + light(p * 4), 0) / 4 < 0.5;

  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    if (opaque) data[i + 3] = Math.round((darkBack ? light(i) : 1 - light(i)) * 255);
    data[i] = data[i + 1] = data[i + 2] = 0;
    if (data[i + 3] < 8) continue;
    const x = p % width, y = Math.floor(p / width);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (x1 < 0) return null;
  // Sin los bordes vacíos: el grosor es el de la punta, no el de la imagen
  const tip = newCanvas(x1 - x0 + 1, y1 - y0 + 1);
  tip.getContext("2d")!.putImageData(image, -x0, -y0);
  return toPng(shrink(tip));
}

// ---------- Fuentes del equipo ----------

type LocalFont = { family: string };
declare global {
  interface Window {
    /** Solo en Chrome y Edge */
    queryLocalFonts?: () => Promise<LocalFont[]>;
  }
}

export const canListFonts = () => "queryLocalFonts" in window;

/** El navegador pide permiso la primera vez */
export async function listInstalledFonts(): Promise<string[]> {
  const fonts = (await window.queryLocalFonts?.()) ?? [];
  return [...new Set(fonts.map((f) => f.family))].sort((a, b) => a.localeCompare(b));
}

/** ¿Está instalada? Si no, el texto mide lo mismo que con la de reserva */
export function isInstalled(family: string) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const width = (font: string) => {
    ctx.font = `72px ${font}`;
    return ctx.measureText("mmmMwWilL10@").width;
  };
  return ["monospace", "serif", "sans-serif"].some((back) => width(`"${family}", ${back}`) !== width(back));
}
