// Goma del modo Vectorial: borra elementos enteros al pasar por encima.
// (La de Canvas borra a trozos: es FREEHAND.eraser, en freehand.ts)
import { distance, type Point } from "@dottosora/core";
import type { Tool, ToolHost, ToolPointer } from "../tool";
import { hits, removeElements, type SceneDoc } from "./elements";

/** Radio de la goma. Con mucho zoom hacia fuera, al menos 4 px de pantalla */
export const eraserReach = (size: number, scale: number) => Math.max(size / 2, 4 / scale);

export function createElementEraserTool(): Tool<SceneDoc> {
  let erased: Set<string> | null = null;
  let last: Point | null = null;

  const erase = (e: ToolPointer, host: ToolHost<SceneDoc>) => {
    if (!erased) return;
    const from = last ?? e.point;
    const reach = eraserReach(host.style().size, e.scale);
    // Se revisa todo el recorrido: con un gesto rápido el ratón salta trazos finos
    const steps = Math.max(1, Math.ceil(distance(from, e.point) / reach));
    for (let i = 1; i <= steps; i++) {
      const p = {
        x: from.x + ((e.point.x - from.x) * i) / steps,
        y: from.y + ((e.point.y - from.y) * i) / steps,
      };
      for (const el of host.doc().elements) {
        if (!el.locked && !erased.has(el.id) && hits(el, p, reach, false)) erased.add(el.id);
      }
    }
    last = e.point;
    host.preview(removeElements(host.doc(), erased));
  };

  return {
    cursor: "crosshair",
    down(e, host) {
      erased = new Set();
      last = null;
      erase(e, host);
    },
    move: erase,
    up(_, host) {
      if (erased) host.commit(removeElements(host.doc(), erased));
      erased = null;
    },
    cancel(host) {
      const active = erased !== null;
      erased = null;
      host.preview(null);
      return active;
    },
    leave(host) {
      erased = null;
      host.preview(null);
    },
  };
}
