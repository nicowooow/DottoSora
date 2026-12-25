// Cálculos para reconocer formas (recognize.ts): repartir los puntos, cerrar el
// trazo, encontrar las esquinas y medir cuánto se parece a una forma.
import { boundsOf, distance, distanceToPolyline, type Point } from "@dottosora/core";

export const TURN = Math.PI * 2;

export const pathLength = (points: Point[]) =>
  points.reduce((sum, p, i) => (i === 0 ? 0 : sum + distance(points[i - 1], p)), 0);

export const diagonal = (points: Point[]) => {
  const b = boundsOf(points);
  return b ? Math.hypot(b.width, b.height) : 0;
};

export const mean = (points: Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

/**
 * count puntos separados lo mismo. Hace falta porque el ratón los deja juntos
 * donde se va despacio, y pesarían más que el resto.
 */
export function resample(points: Point[], count: number): Point[] {
  const step = pathLength(points) / (count - 1);
  const out = [{ x: points[0].x, y: points[0].y }];
  let left = step;
  for (let i = 1; i < points.length && out.length < count; i++) {
    let from = points[i - 1];
    const to = points[i];
    let length = distance(from, to);
    while (length >= left && length > 0 && out.length < count) {
      const t = left / length;
      from = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      out.push(from);
      length -= left;
      left = step;
    }
    left -= length;
  }
  const last = points[points.length - 1];
  while (out.length < count) out.push({ x: last.x, y: last.y });
  return out;
}

/**
 * Si el final vuelve al principio, el contorno sin las puntas que sobran (al
 * cerrar a mano siempre se pasa o falta un poco). null = trazo abierto.
 */
export function closedLoop(points: Point[]): Point[] | null {
  const size = diagonal(points);
  const reach = Math.floor(points.length * 0.18);
  const step = pathLength(points) / points.length;
  let best = { cost: Infinity, gap: Infinity, from: 0, to: 0 };
  for (let i = 0; i < reach; i++) {
    for (let j = points.length - reach; j < points.length; j++) {
      const gap = distance(points[i], points[j]);
      const cost = gap + 0.25 * step * (i + points.length - 1 - j);
      if (cost < best.cost) best = { cost, gap, from: i, to: j };
    }
  }
  if (best.gap > size * 0.2) return null;
  const loop = points.slice(best.from, best.to + 1);
  return pathLength(loop) > size * 1.6 ? loop : null; // ida y vuelta por la misma línea
}

const closed = (polygon: Point[]) => [...polygon, polygon[0]];

/** Lo que se separan los puntos de una línea, de media (0 = encima) */
export const errorTo = (points: Point[], line: Point[]) =>
  Math.sqrt(
    points.reduce((sum, p) => sum + distanceToPolyline(p, line) ** 2, 0) / points.length,
  );
export const errorToPolygon = (points: Point[], polygon: Point[]) =>
  errorTo(points, closed(polygon));

const triangleArea = (a: Point, b: Point, c: Point) =>
  Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;

/** Recta que mejor pasa por unos puntos: uno de ella y su dirección */
function fitLine(points: Point[]) {
  const at = mean(points);
  let xx = 0, yy = 0, xy = 0;
  for (const p of points) {
    xx += (p.x - at.x) ** 2;
    yy += (p.y - at.y) ** 2;
    xy += (p.x - at.x) * (p.y - at.y);
  }
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  return { at, x: Math.cos(angle), y: Math.sin(angle) };
}

function crossing(a: ReturnType<typeof fitLine>, b: ReturnType<typeof fitLine>): Point | null {
  const cross = a.x * b.y - a.y * b.x;
  if (Math.abs(cross) < 0.15) return null; // casi paralelas: se cortan muy lejos
  const t = ((b.at.x - a.at.x) * b.y - (b.at.y - a.at.y) * b.x) / cross;
  return { x: a.at.x + a.x * t, y: a.at.y + a.y * t };
}

/**
 * Las count esquinas más marcadas, como posiciones en points. Quita uno a uno
 * el punto que menos cambia la forma.
 */
export function cornersOf(points: Point[], count: number, isClosed: boolean): number[] {
  const kept = points.map((_, i) => i);
  while (kept.length > count) {
    let least = Infinity, at = -1;
    for (let i = isClosed ? 0 : 1; i < kept.length - (isClosed ? 0 : 1); i++) {
      const before = points[kept[(i - 1 + kept.length) % kept.length]];
      const after = points[kept[(i + 1) % kept.length]];
      const area = triangleArea(before, points[kept[i]], after);
      if (area < least) {
        least = area;
        at = i;
      }
    }
    kept.splice(at, 1);
  }
  return kept;
}

/**
 * Esquinas afinadas: donde se cortan los lados. Así salen bien aunque a mano
 * quedaran redondeadas.
 */
export function sharpCorners(points: Point[], corners: number[], isClosed: boolean): Point[] {
  const size = diagonal(points);
  const count = corners.length;
  const sides = corners.slice(0, isClosed ? count : -1).map((from, i) => {
    const to = corners[(i + 1) % count];
    const side = to > from ? points.slice(from, to + 1) : [...points.slice(from), ...points.slice(0, to + 1)];
    const trim = Math.floor(side.length * 0.18); // sin lo curvo de las esquinas
    const straight = side.slice(trim, side.length - trim);
    return straight.length >= 3 ? fitLine(straight) : null;
  });
  return corners.map((at, i) => {
    const point = points[at];
    const before = sides[isClosed ? (i - 1 + count) % count : i - 1], after = sides[i];
    const cut = before && after && crossing(before, after);
    return cut && distance(cut, point) < size * 0.15 ? cut : point;
  });
}

const turnAt = (a: Point, b: Point, c: Point) => {
  const turn = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
  return turn - TURN * Math.round(turn / TURN);
};

/** Cuánto gira en total un polígono, en vueltas: 1 normal, 2 = estrella de un trazo */
export const windingOf = (polygon: Point[]) =>
  Math.abs(
    polygon.reduce(
      (sum, p, i) =>
        sum +
        turnAt(polygon[(i - 1 + polygon.length) % polygon.length], p, polygon[(i + 1) % polygon.length]),
      0,
    ),
  ) / TURN;

/**
 * Qué parte del giro está en las esquinas: cerca de 1 = lados rectos; baja si
 * es una curva, que gira igual por todas partes.
 */
export function cornerShare(loop: Point[], corners: number[]): number {
  const n = loop.length;
  const reach = Math.max(2, Math.round(n * 0.045));
  const near = new Set(
    corners.flatMap((c) => Array.from({ length: reach * 2 + 1 }, (_, i) => (c - reach + i + n) % n)),
  );
  let all = 0, inCorners = 0;
  // De 3 en 3 puntos: de uno en uno se mediría el temblor de la mano
  for (let i = 0; i < n; i++) {
    const turn = turnAt(loop[(i - 3 + n) % n], loop[i], loop[(i + 3) % n]);
    all += turn;
    if (near.has(i)) inCorners += turn;
  }
  return all === 0 ? 0 : inCorners / all;
}

/** Centro y medios ejes de la elipse con la misma superficie y reparto */
export function fitEllipse(loop: Point[]) {
  let area = 0, cx = 0, cy = 0, xx = 0, yy = 0, xy = 0;
  const o = loop[0]; // cerca del dibujo: con números grandes se pierde precisión
  loop.forEach((p, i) => {
    const next = loop[(i + 1) % loop.length];
    const ax = p.x - o.x, ay = p.y - o.y, bx = next.x - o.x, by = next.y - o.y;
    const cross = ax * by - bx * ay;
    area += cross / 2;
    cx += ((ax + bx) * cross) / 6;
    cy += ((ay + by) * cross) / 6;
    xx += ((ax * ax + ax * bx + bx * bx) * cross) / 12;
    yy += ((ay * ay + ay * by + by * by) * cross) / 12;
    xy += ((ax * by + 2 * ax * ay + 2 * bx * by + bx * ay) * cross) / 24;
  });
  if (Math.abs(area) < 1e-6) return null;
  cx /= area;
  cy /= area;
  xx = xx / area - cx * cx;
  yy = yy / area - cy * cy;
  xy = xy / area - cx * cy;
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  const half = (xx + yy) / 2, spread = Math.hypot((xx - yy) / 2, xy);
  return {
    center: { x: cx + o.x, y: cy + o.y },
    rx: 2 * Math.sqrt(half + spread),
    ry: 2 * Math.sqrt(Math.max(1e-6, half - spread)),
    angle,
  };
}

/** Círculo que mejor pasa por un trazo abierto (mínimos cuadrados) */
export function fitCircle(points: Point[]) {
  const at = mean(points);
  let xx = 0, yy = 0, xy = 0, xz = 0, yz = 0;
  for (const p of points) {
    const x = p.x - at.x, y = p.y - at.y, z = x * x + y * y;
    xx += x * x;
    yy += y * y;
    xy += x * y;
    xz += x * z;
    yz += y * z;
  }
  const det = xx * yy - xy * xy;
  if (Math.abs(det) < 1e-6) return null;
  const x = (xz * yy - yz * xy) / det / 2, y = (yz * xx - xz * xy) / det / 2;
  return {
    center: { x: x + at.x, y: y + at.y },
    r: Math.sqrt(x * x + y * y + (xx + yy) / points.length),
  };
}
