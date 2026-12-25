// Lápiz y goma de Pixel Art: la goma es un lápiz que pinta "nada".
// Shift = línea recta desde donde se empezó.
import { lineCells, type Cell } from "@dottosora/pixel";
import type { Tool, ToolHost } from "../tool";
import { brushCells } from "./brush";
import { cellAt, paintCells, type PixelDoc } from "./doc";

/** Quita la celda del medio en cada esquina: la línea queda siempre de 1 de ancho */
function withoutCorners(path: Cell[]): Cell[] {
  const out: Cell[] = [];
  for (const [i, c] of path.entries()) {
    const before = out.at(-1), after = path[i + 1];
    const corner =
      before && after &&
      Math.abs(before.x - after.x) === 1 && Math.abs(before.y - after.y) === 1 &&
      (c.x === before.x || c.y === before.y) && (c.x === after.x || c.y === after.y);
    if (!corner) out.push(c);
  }
  return out;
}

export function createPixelFreehandTool(kind: "pencil" | "eraser"): Tool<PixelDoc> {
  let path: Cell[] = []; // celdas por las que pasó, sin repetir la última
  let doc: PixelDoc | null = null; // el dibujo con lo pintado hasta ahora

  const paint = (to: Cell, straight: boolean, host: ToolHost<PixelDoc>) => {
    const style = host.style();
    const color = kind === "eraser" ? null : style.color;
    const last = path.at(-1);
    const clean = style.pixelPerfect && style.size === 1;
    // Línea desde la celda anterior: si el ratón va rápido no deja huecos
    const added = straight && path.length > 0 ? lineCells(path[0], to) : lineCells(last ?? to, to);
    path = straight ? added : [...path, ...(last ? added.slice(1) : added)];
    // Si algo ya pintado puede cambiar, se repinta entero; si no, solo lo nuevo
    const again = straight || clean;
    doc = paintCells(
      again || !doc ? host.doc() : doc,
      brushCells(again ? (clean ? withoutCorners(path) : path) : added, style, host.doc()),
      color,
    );
    host.preview(doc);
  };
  const reset = () => {
    path = [];
    doc = null;
  };

  return {
    cursor: "crosshair",
    down: (e, host) => paint(cellAt(e.point), false, host),
    move(e, host) {
      const last = path.at(-1);
      if (!last) return;
      const to = cellAt(e.point);
      if (to.x !== last.x || to.y !== last.y) paint(to, e.shift, host);
    },
    up(_, host) {
      if (doc) host.commit(doc);
      reset();
    },
    cancel(host) {
      const active = path.length > 0;
      reset();
      host.preview(null);
      return active;
    },
    leave(host) {
      reset();
      host.preview(null);
    },
  };
}
