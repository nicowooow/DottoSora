// La "punta" de Pixel Art: grosor, forma, simetría y trama. La comparten lápiz, goma y formas.
import { stampCells, type Cell } from "@dottosora/pixel";
import type { ToolStyle } from "../tool";
import type { PixelDoc } from "./doc";

/** Trama: solo parte de las celdas. Va fija al dibujo, así dos trazos encajan */
export function patternCells(cells: Cell[], pattern: ToolStyle["pattern"]): Cell[] {
  // & 1 = es impar, también con números negativos (lienzo infinito)
  switch (pattern) {
    case "solid":
      return cells;
    case "checker":
      return cells.filter((c) => ((c.x + c.y) & 1) === 0);
    case "dots":
      return cells.filter((c) => (c.x & 1) === 0 && (c.y & 1) === 0);
    case "lines":
      return cells.filter((c) => (c.y & 1) === 0);
  }
}

export function brushCells(cells: Cell[], style: ToolStyle, doc: PixelDoc): Cell[] {
  const stamped = stampCells(cells, style.size, style.tip === "round");
  if (style.mirror === "none") return patternCells(stamped, style.pattern);

  // El eje es el centro de la hoja; en infinito, el origen del dibujo
  const right = doc.infinite ? -1 : doc.grid.width - 1;
  const bottom = doc.infinite ? -1 : doc.grid.height - 1;
  let out = stamped;
  if (style.mirror !== "y") out = [...out, ...out.map((c) => ({ x: right - c.x, y: c.y }))];
  if (style.mirror !== "x") out = [...out, ...out.map((c) => ({ x: c.x, y: bottom - c.y }))];
  return patternCells(out, style.pattern);
}
