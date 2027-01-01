// Encuentra la zona cerrada donde se pulsa, como el bote de pintura de un
// programa de dibujo: se pinta la escena en una imagen, se inunda desde el
// punto hasta chocar con las líneas y el contorno se vuelve a pasar a puntos.
import { growRect, inPolygon, inRect, unionRects, type Point, type Rect, type Size } from "@dottosora/core";
import { withoutEffects } from "./effects";
import { elementBounds, type SceneElement } from "./elements";

/** Lado máximo de la imagen, en px. Más alto = más preciso y más lento */
const MAX_SIDE = 1600;
/** Px de imagen por px del dibujo, si cabe */
const DETAIL = 2;
/** Menos opaco que esto (0–255) cuenta como vacío */
const EMPTY_ALPHA = 20;
/** Diferencia por canal (0–255) para seguir siendo "el mismo color" */
const COLOR_TOLERANCE = 40;

export type Region = {
  /** Contorno y huecos de la zona, en px del dibujo */
  rings: Point[][];
  /** Superficie, en px² del dibujo */
  area: number;
};

/** Lo que se ve en todas las capas: también cierra el paso */
export type Seen = {
  elements: SceneElement[];
  draw: (ctx: CanvasRenderingContext2D) => void;
};

/** Lo que hay bajo el punto: nada, o algo pintado */
export type Probe = { painted: boolean; region: () => Region | null };

/**
 * gap = huecos de hasta estos px entre líneas cuentan como cerrados.
 * sheet = tamaño de la hoja (sus bordes también cierran); null = infinito.
 */
export function probeRegion(
  seen: Seen,
  point: Point,
  gap: number,
  sheet: Size | null,
): Probe | null {
  const visible = seen.elements.filter(
    (el) => !el.hidden && !(el.type === "stroke" && el.erase),
  );
  const drawn = unionRects(visible.map(elementBounds));
  if (!drawn) return null;
  const all: Rect = sheet ? { x: 0, y: 0, ...sheet } : growRect(drawn, 4);
  if (!inRect(point, all)) return null;

  // Primero solo los alrededores, con detalle: el hueco de una letra pequeña
  // se perdería en una imagen de todo el dibujo. Si no basta, el dibujo entero
  const close = createRaster(seen, point, around(point, MAX_SIDE / DETAIL, all), sheet);
  let whole: Raster | null = null;
  const getWhole = () => {
    const { rect } = close;
    if (rect.width >= all.width && rect.height >= all.height) return null;
    return (whole ??= createRaster(seen, point, all, sheet));
  };

  return {
    painted: close.painted,
    region() {
      const exact = findClosed(close, 0) ?? findClosed(getWhole(), 0);
      if (exact || close.painted) return exact;
      // Hay algún hueco. De menor a mayor: tapar de más se come lo pequeño
      for (let size = 2; size < gap; size *= 2) {
        const found = findClosed(close, size);
        if (found) return found;
      }
      const found = findClosed(close, gap) ?? findClosed(getWhole(), gap);
      if (found) return found;
      // Letras abiertas (C, U...): se cierran en recta de una punta a la otra
      const lines = visible.flatMap((el) =>
        el.type === "stroke" && inPolygon(point, el.points)
          ? [[el.points[0], el.points[el.points.length - 1]] as const]
          : [],
      );
      if (lines.length === 0) return null;
      const closed = (raster: Raster | null) => raster && addWalls(raster, lines);
      return findClosed(closed(close), 0) ?? findClosed(closed(getWhole()), 0);
    },
  };
}

/** Cuadrado centrado en el punto, sin salirse de la zona */
function around(p: Point, side: number, all: Rect): Rect {
  const x = Math.max(all.x, p.x - side / 2);
  const y = Math.max(all.y, p.y - side / 2);
  return {
    x,
    y,
    width: Math.min(all.x + all.width, p.x + side / 2) - x,
    height: Math.min(all.y + all.height, p.y + side / 2) - y,
  };
}

/** Un trozo del dibujo pasado a imagen: por qué px se puede pasar */
type Raster = {
  rect: Rect;
  scale: number;
  width: number;
  height: number;
  open: Uint8Array;
  start: number;
  painted: boolean;
  /** Lados de la imagen que son borde de la hoja: también cierran */
  walls: number;
};

function createRaster(seen: Seen, point: Point, rect: Rect, sheet: Size | null): Raster {
  const scale = Math.min(DETAIL, MAX_SIDE / Math.max(rect.width, rect.height));
  const width = Math.max(1, Math.ceil(rect.width * scale));
  const height = Math.max(1, Math.ceil(rect.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.setTransform(scale, 0, 0, scale, -rect.x * scale, -rect.y * scale);
  withoutEffects(() => seen.draw(ctx));
  const { data } = ctx.getImageData(0, 0, width, height);

  const clampTo = (value: number, max: number) => Math.max(0, Math.min(max - 1, Math.floor(value)));
  const start =
    clampTo((point.y - rect.y) * scale, height) * width +
    clampTo((point.x - rect.x) * scale, width);
  const painted = data[start * 4 + 3] > EMPTY_ALPHA;

  let walls = 0;
  if (sheet) {
    if (rect.x <= 0) walls |= LEFT;
    if (rect.y <= 0) walls |= TOP;
    if (rect.x + rect.width >= sheet.width) walls |= RIGHT;
    if (rect.y + rect.height >= sheet.height) walls |= BOTTOM;
  }
  const open = passable(data, start, painted);
  return { rect, scale, width, height, open, start, painted, walls };
}

/** Añade líneas que cierran el paso */
function addWalls(raster: Raster, lines: (readonly [Point, Point])[]): Raster {
  const { rect, scale, width, height } = raster;
  const open = raster.open.slice();
  for (const [a, b] of lines) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * scale * 2);
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const x = Math.floor((a.x + (b.x - a.x) * t - rect.x) * scale);
      const y = Math.floor((a.y + (b.y - a.y) * t - rect.y) * scale);
      if (x >= 0 && y >= 0 && x < width && y < height) open[y * width + x] = 0;
    }
  }
  return { ...raster, open };
}

/** La zona del punto, o null si está abierta. gap = huecos que se tapan, en px del dibujo */
function findClosed(raster: Raster | null, gap: number): Region | null {
  if (!raster) return null;
  const { rect, scale, width, height, open, start, walls } = raster;
  // Tocar los 4 lados de la hoja es estar fuera de todo, no en una zona
  const isOpen = ({ sides }: Flood) => (sides & ~walls) !== 0 || sides === ALL_SIDES;

  let found: Flood;
  const reach = Math.ceil((gap / 2) * scale);
  if (reach === 0) {
    found = flood(open, width, height, start);
    if (isOpen(found)) return null;
  } else {
    // Se engordan las líneas hasta tapar los huecos
    const narrow = shrink(open, width, height, reach);
    const inside = nearest(narrow, open, width, height, start, reach * 2);
    if (inside === null) return null;
    found = flood(narrow, width, height, inside);
    if (isOpen(found)) return null;
    // Recupera lo que quitó el engorde, sin cruzar ninguna línea
    spread(found.mask, open, width, height, Math.ceil(reach * 1.5));
  }
  let pixels = 0;
  for (const value of found.mask) pixels += value;

  // Un poco por debajo de la línea: sin esto queda un borde sin pintar
  spread(found.mask, null, width, height, Math.max(2, Math.round(scale)));
  const rings = trace(found.mask, width, height)
    .map((ring) => simplify(ring, 0.5))
    .filter((ring) => ring.length > 2)
    .map((ring) =>
      ring.map((p) => ({ x: round(p.x / scale + rect.x), y: round(p.y / scale + rect.y) })),
    );
  return rings.length > 0 ? { rings, area: pixels / scale ** 2 } : null;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** 1 = se puede pasar: vacío (o del mismo color, si se pulsó sobre algo pintado) */
function passable(data: Uint8ClampedArray, start: number, painted: boolean): Uint8Array {
  const out = new Uint8Array(data.length / 4);
  const s = start * 4;
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = painted
      ? Number(
          Math.abs(data[p] - data[s]) <= COLOR_TOLERANCE &&
            Math.abs(data[p + 1] - data[s + 1]) <= COLOR_TOLERANCE &&
            Math.abs(data[p + 2] - data[s + 2]) <= COLOR_TOLERANCE &&
            Math.abs(data[p + 3] - data[s + 3]) <= COLOR_TOLERANCE,
        )
      : Number(data[p + 3] <= EMPTY_ALPHA);
  }
  return out;
}

const LEFT = 1, RIGHT = 2, TOP = 4, BOTTOM = 8, ALL_SIDES = 15;
type Flood = { mask: Uint8Array; /** Bordes de la imagen a los que llega */ sides: number };

function flood(open: Uint8Array, width: number, height: number, start: number): Flood {
  const mask = new Uint8Array(open.length);
  const stack = [start];
  mask[start] = 1;
  let sides = 0;
  const visit = (i: number) => {
    if (open[i] && !mask[i]) {
      mask[i] = 1;
      stack.push(i);
    }
  };
  while (stack.length > 0) {
    const i = stack.pop()!;
    const x = i % width, y = (i - x) / width;
    if (x > 0) visit(i - 1); else sides |= LEFT;
    if (x < width - 1) visit(i + 1); else sides |= RIGHT;
    if (y > 0) visit(i - width); else sides |= TOP;
    if (y < height - 1) visit(i + width); else sides |= BOTTOM;
  }
  return { mask, sides };
}

/** Quita los px que están a menos de `reach` de una línea (primero en X, luego en Y) */
function shrink(open: Uint8Array, width: number, height: number, reach: number): Uint8Array {
  const pass = (from: Uint8Array, lines: number, length: number, line: number, step: number) => {
    const to = new Uint8Array(from.length);
    for (let l = 0; l < lines; l++) {
      let wall = -Infinity;
      for (let i = 0; i < length; i++) {
        const at = l * line + i * step;
        if (!from[at]) wall = i;
        to[at] = Number(i - wall > reach);
      }
      wall = Infinity;
      for (let i = length - 1; i >= 0; i--) {
        const at = l * line + i * step;
        if (!from[at]) wall = i;
        if (wall - i <= reach) to[at] = 0;
      }
    }
    return to;
  };
  return pass(pass(open, height, width, width, 1), width, height, 1, width);
}

/** El px libre más cercano al punto, sin cruzar líneas (null = no hay) */
function nearest(
  free: Uint8Array, open: Uint8Array,
  width: number, height: number, start: number, reach: number,
): number | null {
  const seen = new Set([start]);
  let edge = [start];
  for (let step = 0; step <= reach && edge.length > 0; step++) {
    const next: number[] = [];
    for (const i of edge) {
      if (free[i]) return i;
      for (const n of neighbours(i, width, height)) {
        if (open[n] && !seen.has(n)) {
          seen.add(n);
          next.push(n);
        }
      }
    }
    edge = next;
  }
  return null;
}

function neighbours(i: number, width: number, height: number): number[] {
  const x = i % width, y = (i - x) / width;
  const out: number[] = [];
  if (x > 0) out.push(i - 1);
  if (x < width - 1) out.push(i + 1);
  if (y > 0) out.push(i - width);
  if (y < height - 1) out.push(i + width);
  return out;
}

/**
 * Agranda la zona `steps` px. Con `open`, solo por donde se puede pasar.
 * Un paso de cada dos avanza también en diagonal: así crece casi redonda.
 */
function spread(
  mask: Uint8Array, open: Uint8Array | null,
  width: number, height: number, steps: number,
) {
  let edge: number[] = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) edge.push(i);
  for (let step = 0; step < steps; step++) {
    const next: number[] = [];
    for (const i of edge) {
      const add = (n: number) => {
        if (!mask[n] && (!open || open[n])) {
          mask[n] = 1;
          next.push(n);
        }
      };
      const sides = neighbours(i, width, height);
      sides.forEach(add);
      if (step % 2 === 0) continue;
      const x = i % width;
      for (const v of [i - width, i + width]) {
        for (const h of [x > 0 ? -1 : 0, x < width - 1 ? 1 : 0]) {
          // Entre dos px de línea en diagonal no se pasa
          if (h && sides.includes(v) && (!open || (open[v] && open[i + h]))) add(v + h);
        }
      }
    }
    edge = next;
  }
}

/** Contornos de la zona: recorre los lados de los px que dan fuera */
function trace(mask: Uint8Array, width: number, height: number): Point[][] {
  const row = width + 1; // vértices por fila
  const sides = new Map<number, number[]>(); // vértice → siguientes vértices
  const add = (from: number, to: number) => {
    const list = sides.get(from);
    if (list) list.push(to);
    else sides.set(from, [to]);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!mask[i]) continue;
      const v = y * row + x; // esquina de arriba a la izquierda
      if (y === 0 || !mask[i - width]) add(v, v + 1);
      if (x === width - 1 || !mask[i + 1]) add(v + 1, v + 1 + row);
      if (y === height - 1 || !mask[i + width]) add(v + 1 + row, v + row);
      if (x === 0 || !mask[i - 1]) add(v + row, v);
    }
  }
  const rings: Point[][] = [];
  for (const [first, list] of sides) {
    while (list.length > 0) {
      const ring: Point[] = [];
      let at = first;
      do {
        ring.push({ x: at % row, y: Math.floor(at / row) });
        at = sides.get(at)!.pop()!;
      } while (at !== first);
      rings.push(ring);
    }
  }
  return rings;
}

/** Quita los puntos que se apartan menos de `tolerance` (Douglas-Peucker) */
function simplify(ring: Point[], tolerance: number): Point[] {
  // Se parte en dos por el punto más lejano: un anillo no tiene extremos
  let far = 0;
  const away = (i: number) => Math.hypot(ring[i].x - ring[0].x, ring[i].y - ring[0].y);
  for (let i = 1; i < ring.length; i++) if (away(i) > away(far)) far = i;

  const points = [...ring, ring[0]];
  const keep = new Uint8Array(points.length);
  keep[0] = keep[far] = 1;
  const stack = [[0, far], [far, points.length - 1]];
  while (stack.length > 0) {
    const [from, to] = stack.pop()!;
    const a = points[from], b = points[to];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    let worst = tolerance, index = -1;
    for (let i = from + 1; i < to; i++) {
      const p = points[i];
      const off = Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / length;
      if (off > worst) {
        worst = off;
        index = i;
      }
    }
    if (index !== -1) {
      keep[index] = 1;
      stack.push([from, index], [index, to]);
    }
  }
  return points.slice(0, -1).filter((_, i) => keep[i]);
}
