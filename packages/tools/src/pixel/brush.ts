// La "punta" de Pixel Art: grosor, forma y simetría. La comparten lápiz, goma y formas.
import { stampCells, type Cell } from "@dottosora/pixel";
import type { ToolStyle } from "../tool";
import type { PixelDoc } from "./doc";

export function brushCells(cells: Cell[], style: ToolStyle, doc: PixelDoc): Cell[] {
  const stamped = stampCells(cells, style.size, style.tip === "round");
  if (style.mirror === "none") return stamped;

  // El eje es el centro de la hoja; en infinito, el origen del dibujo
  const right = doc.infinite ? -1 : doc.grid.width - 1;
  const bottom = doc.infinite ? -1 : doc.grid.height - 1;
  let out = stamped;
  if (style.mirror !== "y") out = [...out, ...out.map((c) => ({ x: right - c.x, y: c.y }))];
  if (style.mirror !== "x") out = [...out, ...out.map((c) => ({ x: c.x, y: bottom - c.y }))];
  return out;
}
