// Luces y sombras: aclara u oscurece lo que ya está pintado. Shift = al revés.
import type { Color } from "@dottosora/core";
import { lineCells, type Cell } from "@dottosora/pixel";
import type { Tool, ToolHost, ToolPointer } from "../tool";
import { brushCells } from "./brush";
import { cellAt, getCell, paintPixels, type PixelDoc } from "./doc";
import { keyOf, type PixelCell } from "./marks";

/** Mezcla un "#rrggbb" con blanco o negro. amount: 0–1 */
function mixWith(color: Color, shade: "light" | "dark", amount: number): Color {
  const target = shade === "light" ? 255 : 0;
  const channels = [1, 3, 5].map((i) => {
    const value = parseInt(color.slice(i, i + 2), 16);
    return Math.round(value + (target - value) * amount).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** limit: el color más parecido que permite la paleta */
export function shadeColor(
  color: Color,
  shade: "light" | "dark",
  amount: number,
  limit: (color: Color) => Color,
): Color {
  // Con paleta fija, un paso pequeño puede dar el mismo color: se busca el siguiente
  for (let by = amount; by < 1; by += 0.05) {
    const next = limit(mixWith(color, shade, by));
    if (next.toLowerCase() !== color.toLowerCase()) return next;
  }
  return color;
}

export function createShadeTool(limit: (color: Color) => Color): Tool<PixelDoc> {
  let last: Cell | null = null;
  let doc: PixelDoc | null = null;
  let done = new Set<string>(); // cada celda cambia una vez por trazo, aunque se repase

  const paint = (e: ToolPointer, host: ToolHost<PixelDoc>) => {
    const style = host.style();
    const to = cellAt(e.point);
    const shade = e.shift === (style.shade === "light") ? "dark" : "light";
    const changed: PixelCell[] = [];
    for (const c of brushCells(lineCells(last ?? to, to), style, host.doc())) {
      const color = getCell(host.doc(), c);
      if (!color || done.has(keyOf(c))) continue;
      done.add(keyOf(c));
      changed.push({ ...c, color: shadeColor(color, shade, style.shadeAmount, limit) });
    }
    doc = paintPixels(doc ?? host.doc(), changed);
    last = to;
    host.preview(doc);
  };
  const reset = () => {
    last = null;
    doc = null;
    done = new Set();
  };

  return {
    cursor: "crosshair",
    down: paint,
    move(e, host) {
      if (last) paint(e, host);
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
