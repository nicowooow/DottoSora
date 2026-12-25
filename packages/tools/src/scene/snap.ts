// Al mover, "pegarse" a los bordes y centros de los demás elementos y de la hoja.
import type { Rect, Size } from "@dottosora/core";
import { elementBounds, type SceneElement } from "./elements";

/** Posiciones a las que se puede pegar */
export type SnapTargets = { x: number[]; y: number[] };
/** Línea que se enseña cuando se ha pegado. at = su posición en ese eje */
export type SnapGuide = { axis: "x" | "y"; at: number };

const linesOf = (start: number, length: number) => [start, start + length / 2, start + length];

export function snapTargets(others: SceneElement[], sheet: Size | null): SnapTargets {
  const rects: Rect[] = others.map(elementBounds);
  if (sheet) rects.push({ x: 0, y: 0, ...sheet });
  return {
    x: rects.flatMap((r) => linesOf(r.x, r.width)),
    y: rects.flatMap((r) => linesOf(r.y, r.height)),
  };
}

/** Cuánto hay que corregir la posición de moved. near = distancia a la que se pega */
export function snapTo(moved: Rect, targets: SnapTargets, near: number) {
  const guides: SnapGuide[] = [];
  const closest = (axis: "x" | "y", lines: number[]) => {
    let best: { by: number; at: number } | null = null;
    for (const at of targets[axis]) {
      for (const line of lines) {
        const by = at - line;
        if (Math.abs(by) <= near && (!best || Math.abs(by) < Math.abs(best.by))) best = { by, at };
      }
    }
    if (!best) return 0;
    guides.push({ axis, at: best.at });
    return best.by;
  };
  const x = closest("x", linesOf(moved.x, moved.width));
  const y = closest("y", linesOf(moved.y, moved.height));
  return { x, y, guides };
}
