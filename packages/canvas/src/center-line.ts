// Por dónde va el centro del trazo: los puntos de la mano, sin su temblor.
//
// perfect-freehand trae su suavizado (streamline), pero va por detrás de la mano:
// recorta las curvas y al final salta hasta el último punto. En letras pequeñas
// escritas rápido, el trazo no pasa por donde pasó la mano. Aquí cada punto se
// suaviza mirando a los dos lados, y no se retrasa.
import { distance, type Point } from "@dottosora/core";

/** Cuánto pesa un punto se mide con el grosor, pero no más de esto (px) */
const MAX_UNIT = 2;

/**
 * Quita el temblor. Los vecinos pesan menos cuanto más lejos, medido sobre el
 * trazo: con puntos separados (mano rápida) casi no cambia, y no recorta letras.
 */
function steady(points: Point[], streamline: number, size: number): Point[] {
  if (streamline <= 0 || points.length < 3) return points;
  const fade = Math.min(size / 4, MAX_UNIT) / -Math.log(0.85 * Math.min(1, streamline));
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + distance(points[i - 1], points[i]));
  const length = at[at.length - 1];

  return points.map((p, i) => {
    // Lo mismo a cada lado: los extremos no se mueven
    const reach = Math.min(fade * 4, at[i], length - at[i]);
    let x = p.x, y = p.y, total = 1;
    const add = (j: number) => {
      const weight = Math.exp(-Math.abs(at[j] - at[i]) / fade);
      x += points[j].x * weight;
      y += points[j].y * weight;
      total += weight;
    };
    for (let j = i - 1; j >= 0 && at[i] - at[j] <= reach; j--) add(j);
    for (let j = i + 1; j < points.length && at[j] - at[i] <= reach; j++) add(j);
    return { ...p, x: x / total, y: y / total };
  });
}

/**
 * Rellena los huecos con una curva que pasa por todos los puntos (Catmull-Rom
 * centrípeta: no hace bucles en las esquinas). Si no, se verían rectas y picos.
 */
export function fillGaps(points: Point[], step: number): Point[] {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const b = points[i - 1], c = points[i];
    const parts = Math.ceil(distance(b, c) / step);
    if (parts > 1) {
      const a = points[i - 2] ?? b, d = points[i + 1] ?? c;
      const ab = Math.sqrt(distance(a, b)), bc = Math.sqrt(distance(b, c)), cd = Math.sqrt(distance(c, d));
      // Hacia dónde va la curva al salir de b y al llegar a c
      const slope = (axis: "x" | "y") => {
        const straight = c[axis] - b[axis];
        return {
          from: ab === 0 ? straight : straight + bc * ((b[axis] - a[axis]) / ab - (c[axis] - a[axis]) / (ab + bc)),
          to: cd === 0 ? straight : straight + bc * ((d[axis] - c[axis]) / cd - (d[axis] - b[axis]) / (bc + cd)),
        };
      };
      const x = slope("x"), y = slope("y");
      for (let n = 1; n < parts; n++) {
        const t = n / parts, t2 = t * t, t3 = t2 * t;
        const curve = (axis: "x" | "y", { from, to }: { from: number; to: number }) =>
          (2 * t3 - 3 * t2 + 1) * b[axis] + (t3 - 2 * t2 + t) * from +
          (3 * t2 - 2 * t3) * c[axis] + (t3 - t2) * to;
        out.push({
          x: curve("x", x),
          y: curve("y", y),
          ...(b.pressure !== undefined && c.pressure !== undefined && {
            pressure: b.pressure + (c.pressure - b.pressure) * t,
          }),
        });
      }
    }
    out.push(c);
  }
  return out;
}

export function centerLine(points: Point[], streamline: number, size: number): Point[] {
  // Parado en el mismo sitio: esos puntos no dicen hacia dónde va
  const moved = points.filter((p, i) => i === 0 || distance(p, points[i - 1]) > 0);
  if (moved.length < 2) return moved;
  return fillGaps(steady(moved, streamline, size), Math.max(0.5, size / 3));
}
