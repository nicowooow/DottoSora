// La "punta" de Pixel Art: grosor, forma, simetría y trama. La comparten lápiz, goma y formas.
import { tipCells } from "@dottosora/canvas";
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

/** La punta propia si se eligió una y está cargada; si no, la cuadrada o redonda */
function stamp(cells: Cell[], { size, tip, customTip }: ToolStyle): Cell[] {
  const mask = customTip && size > 1 && tipCells(customTip, size);
  if (!mask) return stampCells(cells, size, tip === "round");
  const out = new Map<string, Cell>();
  for (const c of cells) {
    for (const m of mask) {
      const cell = { x: c.x + m.x, y: c.y + m.y };
      out.set(`${cell.x},${cell.y}`, cell);
    }
  }
  return [...out.values()];
}

export function brushCells(cells: Cell[], style: ToolStyle, doc: PixelDoc): Cell[] {
  const stamped = stamp(cells, style);
  if (style.mirror === "none") return patternCells(stamped, style.pattern);

  // El eje es el centro de la hoja; en infinito, el origen del dibujo
  const right = doc.infinite ? -1 : doc.grid.width - 1;
  const bottom = doc.infinite ? -1 : doc.grid.height - 1;
  let out = stamped;
  if (style.mirror !== "y") out = [...out, ...out.map((c) => ({ x: right - c.x, y: c.y }))];
  if (style.mirror !== "x") out = [...out, ...out.map((c) => ({ x: c.x, y: bottom - c.y }))];
  return patternCells(out, style.pattern);
}
