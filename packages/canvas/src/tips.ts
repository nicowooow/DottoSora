// Puntas de pincel propias: una imagen que se estampa a lo largo del trazo.
// El trazo solo guarda el id de su punta; aquí están las cargadas. Solo cuenta
// la transparencia de la imagen: el color lo pone el trazo.
import { canvasOptions, onPainterChange, type Color, type Point, type Rect } from "@dottosora/core";
import type { Stroke } from "./stroke";

export type StampBrush = {
  /** Punta registrada con registerTip */
  id: string;
  /** Distancia entre estampas, en partes del grosor (0.1 = muy juntas) */
  spacing: number;
  /** Gira la punta hacia donde va el trazo */
  follow: boolean;
};

const tips = new Map<string, HTMLCanvasElement>();
const listeners = new Set<() => void>();

export function registerTip(id: string, image: HTMLCanvasElement) {
  tips.set(id, image);
  changed();
}
export function removeTip(id: string) {
  if (tips.delete(id)) changed();
}
export const hasTip = (id: string) => tips.has(id);

/** Avisa al cargar o quitar puntas: hay que repintar. Devuelve cómo dejar de escuchar */
export function onTipsChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function changed() {
  tinted.clear();
  masks.clear();
  bitmaps.clear();
  listeners.forEach((l) => l());
}

// ---------- Para Pixel Art ----------

const masks = new Map<string, Point[] | null>();

/** Celdas que pinta la punta con ese tamaño, desde su centro. null = no está cargada */
export function tipCells(id: string, size: number): Point[] | null {
  const key = `${id}|${size}`;
  const cached = masks.get(key);
  if (cached !== undefined) return cached;
  const tip = tips.get(id);
  if (!tip) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  const scale = size / Math.max(tip.width, tip.height);
  const width = tip.width * scale, height = tip.height * scale;
  ctx.drawImage(tip, (size - width) / 2, (size - height) / 2, width, height);
  const { data } = ctx.getImageData(0, 0, size, size);
  const middle = Math.floor(size / 2);
  const cells: Point[] = [];
  for (let i = 0; i < size * size; i++) {
    if (data[i * 4 + 3] >= 110) cells.push({ x: (i % size) - middle, y: Math.floor(i / size) - middle });
  }
  const out = cells.length > 0 ? cells : [{ x: 0, y: 0 }]; // muy pequeña: al menos una
  masks.set(key, out);
  return out;
}

// ---------- Estampar ----------

const tinted = new Map<string, HTMLCanvasElement>();

function tintedTip(id: string, color: Color) {
  const key = `${id}|${color}`;
  let out = tinted.get(key);
  if (!out) {
    const tip = tips.get(id)!;
    out = document.createElement("canvas");
    out.width = tip.width;
    out.height = tip.height;
    const ctx = out.getContext("2d", canvasOptions())!;
    ctx.drawImage(tip, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, out.width, out.height);
    if (tinted.size > 60) tinted.clear();
    tinted.set(key, out);
  }
  return out;
}

/** Más estampas que esto no se notan y tardan: se separan un poco */
const MAX_STAMPS = 4000;

type Stamp = Point & { size: number; angle: number };

function stampsOf({ points, size, feel }: Stroke, { spacing, follow }: StampBrush): Stamp[] {
  const thinning = feel?.thinning ?? 0;
  const width = (p: Point) => size * Math.max(0.08, 1 - thinning * (1 - (p.pressure ?? 1)));
  const [first] = points;
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  const least = Math.max(0.5, length / MAX_STAMPS);
  const stamps: Stamp[] = [{ x: first.x, y: first.y, size: width(first), angle: 0 }];
  let left = Math.max(least, width(first) * spacing);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = follow ? Math.atan2(b.y - a.y, b.x - a.x) : 0;
    let at = left;
    while (at <= step) {
      const t = at / step;
      const from = width(a), now = from + (width(b) - from) * t;
      stamps.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, size: now, angle });
      at += Math.max(least, now * spacing);
    }
    left = at - step;
  }
  if (stamps.length > 1) stamps[0].angle = stamps[1].angle;
  return stamps;
}

function paint(ctx: CanvasRenderingContext2D, stroke: Stroke, brush: StampBrush) {
  const tip = tintedTip(brush.id, stroke.color);
  const side = Math.max(tip.width, tip.height);
  ctx.imageSmoothingQuality = "high";
  for (const { x, y, size, angle } of stampsOf(stroke, brush)) {
    const width = (tip.width / side) * size, height = (tip.height / side) * size;
    if (angle === 0) {
      ctx.drawImage(tip, x - width / 2, y - height / 2, width, height);
      continue;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(tip, -width / 2, -height / 2, width, height);
    ctx.restore();
  }
}

/** Zona que ocupa el trazo. La punta girada asoma por las esquinas */
function areaOf({ points, size }: Stroke): Rect {
  const by = size * 0.75;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { x: x0 - by, y: y0 - by, width: x1 - x0 + by * 2, height: y1 - y0 + by * 2 };
}

// Un trazo son cientos de estampas: se guarda ya pintado, como imagen. Las más
// antiguas se tiran al pasar de MAX_PIXELS, para no llenar la memoria.
type Bitmap = { canvas: HTMLCanvasElement; area: Rect; scale: number };
const bitmaps = new Map<Stroke, Bitmap>();
const seen = new WeakSet<Stroke>();
const MAX_PIXELS = 24_000_000;
const MAX_SIDE = 3000;
let scratch: HTMLCanvasElement | undefined;
onPainterChange(() => {
  tinted.clear();
  bitmaps.clear();
  scratch = undefined;
});

function render(stroke: Stroke, brush: StampBrush, wanted: number, canvas: HTMLCanvasElement): Bitmap {
  const area = areaOf(stroke);
  const scale = Math.min(wanted, MAX_SIDE / Math.max(area.width, area.height));
  canvas.width = Math.max(1, Math.ceil(area.width * scale)); // también lo limpia
  canvas.height = Math.max(1, Math.ceil(area.height * scale));
  const ctx = canvas.getContext("2d", canvasOptions())!;
  ctx.scale(scale, scale);
  ctx.translate(-area.x, -area.y);
  paint(ctx, stroke, brush);
  return { canvas, area, scale };
}

function bitmapOf(stroke: Stroke, brush: StampBrush, wanted: number): Bitmap {
  // Mientras se dibuja, cada movimiento es un trazo nuevo: no se guardan
  if (!seen.has(stroke)) {
    seen.add(stroke);
    scratch ??= document.createElement("canvas");
    return render(stroke, brush, wanted, scratch);
  }
  let bitmap = bitmaps.get(stroke);
  const capped = bitmap && Math.max(bitmap.canvas.width, bitmap.canvas.height) >= MAX_SIDE - 1;
  if (!bitmap || (bitmap.scale < wanted * 0.99 && !capped) || bitmap.scale > wanted * 5) {
    // Con margen: al acercar poco a poco no se repinta a cada paso
    bitmap = render(stroke, brush, wanted * 1.4, document.createElement("canvas"));
  }
  bitmaps.delete(stroke);
  bitmaps.set(stroke, bitmap); // al final: la usada más tarde
  let pixels = 0;
  for (const { canvas } of bitmaps.values()) pixels += canvas.width * canvas.height;
  for (const [old, { canvas }] of bitmaps) {
    if (pixels <= MAX_PIXELS || old === stroke) break;
    pixels -= canvas.width * canvas.height;
    bitmaps.delete(old);
  }
  return bitmap;
}

/** false = su punta no está cargada */
export function drawStamped(ctx: CanvasRenderingContext2D, stroke: Stroke): boolean {
  const { stamp } = stroke;
  if (!stamp || !tips.has(stamp.id)) return false;
  const { a, b } = ctx.getTransform();
  const { canvas, area } = bitmapOf(stroke, stamp, Math.hypot(a, b));
  ctx.save();
  // De una vez: si no, la transparencia se sumaría en cada estampa
  ctx.globalAlpha *= stroke.opacity ?? 1;
  ctx.drawImage(canvas, area.x, area.y, area.width, area.height);
  ctx.restore();
  return true;
}

/** Para el .svg, donde no hay estampas: el trazo como imagen */
export function stampedImage(stroke: Stroke): ({ src: string } & Rect) | null {
  const { stamp } = stroke;
  if (!stamp || !tips.has(stamp.id)) return null;
  const { canvas, area } = render(stroke, stamp, 2, document.createElement("canvas"));
  return { src: canvas.toDataURL("image/png"), ...area };
}
