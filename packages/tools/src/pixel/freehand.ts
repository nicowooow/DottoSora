// Lápiz y goma de Pixel Art: la goma es un lápiz que pinta "nada".
import { lineCells, type Cell } from "@dottosora/pixel";
import type { Tool, ToolHost } from "../tool";
import { brushCells } from "./brush";
import { cellAt, paintCells, type PixelDoc } from "./doc";

export function createPixelFreehandTool(kind: "pencil" | "eraser"): Tool<PixelDoc> {
  let last: Cell | null = null;
  let doc: PixelDoc | null = null; // el dibujo con lo pintado hasta ahora

  const paint = (to: Cell, host: ToolHost<PixelDoc>) => {
    const style = host.style();
    // Línea desde la celda anterior: si el ratón va rápido no deja huecos
    const cells = brushCells(lineCells(last ?? to, to), style, host.doc());
    doc = paintCells(doc ?? host.doc(), cells, kind === "eraser" ? null : style.color);
    last = to;
    host.preview(doc);
  };
  const reset = () => {
    last = null;
    doc = null;
  };

  return {
    cursor: "crosshair",
    down: (e, host) => paint(cellAt(e.point), host),
    move(e, host) {
      if (!last) return;
      const to = cellAt(e.point);
      if (to.x !== last.x || to.y !== last.y) paint(to, host);
    },
    up(_, host) {
      if (doc) host.commit(doc);
      reset();
    },
    cancel(host) {
      const active = last !== null;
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
