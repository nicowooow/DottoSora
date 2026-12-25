// Seleccionar y Lazo de Pixel Art: marcan celdas para moverlas o borrarlas.
import { inPolygon, rectFromPoints, type Color, type Point } from "@dottosora/core";
import type { Cell } from "@dottosora/pixel";
import { drawLasso, drawMarquee } from "../shared/overlay";
import type { Tool } from "../tool";
import { cellAt, getCell, paintCells, type PixelDoc } from "./doc";

const keyOf = (c: Cell) => `${c.x},${c.y}`;

export function createPixelSelectionTool(area: "rect" | "lasso"): Tool<PixelDoc> {
  let selected = new Map<string, Cell>();
  let zone: Point[] | null = null;
  let moving: { from: Cell; dx: number; dy: number } | null = null;

  const zoneRect = (points: Point[]) => {
    const a = cellAt(points[0]), b = cellAt(points[points.length - 1]);
    const r = rectFromPoints(a, b);
    return { ...r, width: r.width + 1, height: r.height + 1 }; // celdas completas
  };

  /** Solo las celdas que existen: en infinito la zona puede ser enorme */
  const cellsIn = (doc: PixelDoc, points: Point[]) => {
    const { grid, origin } = doc;
    const r = area === "rect" ? zoneRect(points) : null;
    const cells = new Map<string, Cell>();
    for (let y = origin.y; y < origin.y + grid.height; y++) {
      for (let x = origin.x; x < origin.x + grid.width; x++) {
        const inside = r
          ? x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height
          : inPolygon({ x: x + 0.5, y: y + 0.5 }, points); // centro de la celda
        if (inside) cells.set(keyOf({ x, y }), { x, y });
      }
    }
    return cells;
  };

  const shift = (c: Cell, dx: number, dy: number): Cell => ({ x: c.x + dx, y: c.y + dy });

  const moved = (doc: PixelDoc, dx: number, dy: number, copy: boolean): PixelDoc => {
    const byColor = new Map<Color, Cell[]>(); // se pinta por colores: una copia por color
    for (const c of selected.values()) {
      const color = getCell(doc, c);
      if (!color) continue; // lo transparente no tapa lo de debajo
      const list = byColor.get(color);
      if (list) list.push(shift(c, dx, dy));
      else byColor.set(color, [shift(c, dx, dy)]);
    }
    let next = copy ? doc : paintCells(doc, [...selected.values()], null);
    for (const [color, cells] of byColor) next = paintCells(next, cells, color);
    return next;
  };

  return {
    cursor: "default",
    down(e, host) {
      const cell = cellAt(e.point);
      if (selected.has(keyOf(cell))) {
        moving = { from: cell, dx: 0, dy: 0 };
      } else {
        selected = new Map();
        zone = [e.point];
      }
      host.redraw();
    },
    move(e, host) {
      if (moving) {
        const cell = cellAt(e.point);
        const dx = cell.x - moving.from.x, dy = cell.y - moving.from.y;
        if (dx === moving.dx && dy === moving.dy) return;
        moving = { ...moving, dx, dy };
        host.preview(moved(host.doc(), dx, dy, host.style().copy));
      } else if (zone) {
        zone = area === "lasso" ? [...zone, e.point] : [zone[0], e.point];
        host.redraw();
      }
    },
    up(_, host) {
      if (moving && (moving.dx !== 0 || moving.dy !== 0)) {
        const { dx, dy } = moving;
        host.commit(moved(host.doc(), dx, dy, host.style().copy));
        selected = new Map(
          [...selected.values()].map((c) => shift(c, dx, dy)).map((c) => [keyOf(c), c]),
        );
      }
      if (zone && zone.length > 1) selected = cellsIn(host.doc(), zone);
      moving = null;
      zone = null;
      host.redraw();
    },
    key(key, host) {
      if ((key !== "Delete" && key !== "Backspace") || selected.size === 0) return false;
      host.commit(paintCells(host.doc(), [...selected.values()], null));
      selected = new Map();
      host.redraw();
      return true;
    },
    cancel(host) {
      const active = moving !== null || zone !== null || selected.size > 0;
      if (!moving) selected = new Map(); // a medio mover: vuelve, pero sigue marcado
      moving = null;
      zone = null;
      host.preview(null);
      return active;
    },
    leave(host) {
      selected = new Map();
      moving = null;
      zone = null;
      host.preview(null);
    },
    drawOverlay(ctx, scale) {
      if (zone && area === "lasso") drawLasso(ctx, scale, zone);
      else if (zone) drawMarquee(ctx, scale, zoneRect(zone));

      const { dx, dy } = moving ?? { dx: 0, dy: 0 };
      ctx.fillStyle = "rgb(95 230 240 / 0.3)";
      for (const c of selected.values()) ctx.fillRect(c.x + dx, c.y + dy, 1, 1);
    },
  };
}
