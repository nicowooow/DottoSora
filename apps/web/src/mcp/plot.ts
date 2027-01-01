// La curva de una función: dónde va cada punto, sin unir lo que está partido (1/x en 0).
import type { Point } from "@dottosora/core";

type Fn = (x: number) => number;
type Range = [from: number, to: number];

const SAMPLES = 600;
/** Lo que se puede apartar la curva al quitarle puntos, en px del dibujo */
const TOLERANCE = 0.05;

/** El alto que enseña bien la curva: si se dispara (1/x, tan x), sin esos extremos */
export function autoRange(fn: Fn | null, [from, to]: Range, dots: Point[]): Range {
  const values = dots.map((p) => p.y);
  let low = Math.min(...values), high = Math.max(...values);
  if (fn) {
    const all = Array.from({ length: SAMPLES + 1 }, (_, i) => fn(from + ((to - from) * i) / SAMPLES))
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    if (all.length > 0) {
      const at = (part: number) => all[Math.round((all.length - 1) * part)];
      const usual = at(0.95) - at(0.05);
      const wild = usual > 0 && all.at(-1)! - all[0] > usual * 4;
      low = Math.min(low, wild ? at(0.05) - usual * 0.5 : all[0]);
      high = Math.max(high, wild ? at(0.95) + usual * 0.5 : all.at(-1)!);
    }
  }
  if (!Number.isFinite(low) || !Number.isFinite(high)) return [-10, 10];
  // Cerca del 0, que se vea el eje
  if (low > 0 && low <= high - low) low = 0;
  if (high < 0 && -high <= high - low) high = 0;
  if (low === high) return low === 0 ? [-1, 1] : [Math.min(0, low * 1.5), Math.max(0, low * 1.5)];
  const air = (high - low) * 0.08;
  return [low === 0 ? 0 : low - air, high === 0 ? 0 : high + air];
}

/** Los trozos de la curva dentro de la caja, ya en px del dibujo */
export function curvePieces(
  fn: Fn,
  [from, to]: Range,
  [low, high]: Range,
  toX: (x: number) => number,
  toY: (y: number) => number,
): Point[][] {
  const tall = high - low;
  const pieces: Point[][] = [];
  let piece: Point[] = [];
  const end = () => {
    if (piece.length > 1) pieces.push(simplify(piece.map((p) => ({ x: toX(p.x), y: toY(p.y) })), TOLERANCE));
    piece = [];
  };
  const inside = (y: number) => y >= low && y <= high;
  const cap = (y: number) => Math.max(low - tall, Math.min(high + tall, y));

  /** Hasta dónde llega de verdad: entre uno con valor y otro sin él (sqrt(x) en 0) */
  const edge = (good: number, bad: number): Point => {
    for (let i = 0; i < 50; i++) {
      const middle = (good + bad) / 2;
      if (Number.isFinite(fn(middle))) good = middle;
      else bad = middle;
    }
    return { x: good, y: fn(good) };
  };
  /** ¿Hay un salto entre los dos? Se busca acercándose por la mitad que más cambia */
  const jumps = (a: Point, b: Point) => {
    let [x1, y1, x2, y2] = [a.x, cap(a.y), b.x, cap(b.y)];
    for (let i = 0; i < 40 && Math.abs(y2 - y1) > tall * 0.02; i++) {
      const x = (x1 + x2) / 2, value = fn(x);
      if (!Number.isFinite(value)) return true;
      const y = cap(value);
      if (Math.abs(y - y1) > Math.abs(y2 - y)) [x2, y2] = [x, y];
      else [x1, y1] = [x, y];
    }
    return Math.abs(y2 - y1) > tall * 0.02;
  };
  const join = (a: Point, b: Point) => {
    if (!inside(a.y) && !inside(b.y) && a.y > high === b.y > high) return end();
    if (jumps(a, b)) {
      end();
      if (inside(b.y)) piece = [b];
      return;
    }
    const cross = (limit: number): Point => ({ x: a.x + ((b.x - a.x) * (limit - a.y)) / (b.y - a.y), y: limit });
    if (!inside(a.y)) piece = [cross(a.y > high ? high : low)];
    else if (piece.length === 0) piece = [a];
    if (inside(b.y)) piece.push(b);
    else {
      piece.push(cross(b.y > high ? high : low));
      end();
    }
  };

  let last: Point | null = null;
  for (let i = 0; i <= SAMPLES; i++) {
    const x = from + ((to - from) * i) / SAMPLES;
    const next: Point = { x, y: fn(x) };
    const before = from + ((to - from) * (i - 1)) / SAMPLES;
    if (Number.isFinite(next.y)) {
      if (last) join(last, next);
      else if (i > 0) join(edge(x, before), next);
      last = next;
    } else {
      if (last) join(last, edge(last.x, x));
      end();
      last = null;
    }
  }
  end();
  return pieces;
}

/** Quita los puntos que se apartan menos de `tolerance` (Douglas-Peucker) */
function simplify(points: Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [from, to] = stack.pop()!;
    const a = points[from], b = points[to];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    let worst = tolerance, index = -1;
    for (let i = from + 1; i < to; i++) {
      const p = points[i];
      const off = Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / length;
      if (off > worst) [worst, index] = [off, i];
    }
    if (index !== -1) {
      keep[index] = 1;
      stack.push([from, index], [index, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Números redondos para el eje: de 1, 2 o 5 en 5... `count` = cuántos caben */
export function ticksOf([from, to]: Range, count: number): number[] {
  const rough = (to - from) / Math.max(1, count);
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = unit * ([1, 2, 5].find((n) => n * unit >= rough * 0.999) ?? 10);
  const ticks: number[] = [];
  for (let n = Math.ceil(from / step - 1e-9); n * step <= to + step * 1e-9; n++) ticks.push(Number((n * step).toPrecision(12)));
  return ticks;
}
