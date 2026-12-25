// Línea, rectángulo y elipse de Pixel Art. Shift = 45° / cuadrado / círculo.
import { snapAngle, snapSquare } from "@dottosora/core";
import { ellipseCells, lineCells, rectCells, solidCells, type Cell } from "@dottosora/pixel";
import type { Tool, ToolHost, ToolPointer } from "../tool";
import { brushCells } from "./brush";
import { cellAt, paintCells, type PixelDoc } from "./doc";

const CELLS = { line: lineCells, rect: rectCells, ellipse: ellipseCells };

export function createPixelShapeTool(kind: keyof typeof CELLS): Tool<PixelDoc> {
  let from: Cell | null = null;
  let doc: PixelDoc | null = null;

  const update = (e: ToolPointer, host: ToolHost<PixelDoc>) => {
    if (!from) return;
    let to = cellAt(e.point);
    if (e.shift) {
      const snapped = kind === "line" ? snapAngle(from, to) : snapSquare(from, to);
      to = { x: Math.round(snapped.x), y: Math.round(snapped.y) };
    }
    const style = host.style();
    const outline = brushCells(CELLS[kind](from, to), style, host.doc());
    // El relleno va aparte: con simetría, cada copia se rellena por separado
    const inside =
      style.shapeMode === "outline" || kind === "line"
        ? []
        : brushCells(solidCells(CELLS[kind](from, to)), { ...style, size: 1 }, host.doc());
    doc = paintCells(host.doc(), [...outline, ...inside], style.color);
    host.preview(doc);
  };
  const reset = () => {
    from = null;
    doc = null;
  };

  return {
    cursor: "crosshair",
    down(e, host) {
      from = cellAt(e.point);
      update(e, host);
    },
    move: update,
    up(_, host) {
      if (doc) host.commit(doc);
      reset();
    },
    cancel(host) {
      const active = from !== null;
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
