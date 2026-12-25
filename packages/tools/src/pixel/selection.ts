// Seleccionar y Lazo de Pixel Art: marcan celdas para moverlas o borrarlas.
//   flechas = mover 1 celda (con Shift, 8)
import { inPolygon, rectFromPoints, type Point } from "@dottosora/core";
import type { Cell } from "@dottosora/pixel";
import { drawLasso, drawMarquee } from "../shared/overlay";
import type { Tool, ToolHost } from "../tool";
import { cellAt, paintPixels, type PixelDoc } from "./doc";
import { keyOf, liftMarks, markCells, type Marks } from "./marks";

const ARROWS: Record<string, Cell | undefined> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

export function createPixelSelectionTool(area: "rect" | "lasso", marks: Marks): Tool<PixelDoc> {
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
    const cells: Cell[] = [];
    for (let y = origin.y; y < origin.y + grid.height; y++) {
      for (let x = origin.x; x < origin.x + grid.width; x++) {
        const inside = r
          ? x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height
          : inPolygon({ x: x + 0.5, y: y + 0.5 }, points); // centro de la celda
        if (inside) cells.push({ x, y });
      }
    }
    return cells;
  };

  /** El dibujo con lo marcado en otro sitio, y cómo queda levantado */
  const shifted = (doc: PixelDoc, dx: number, dy: number, copy: boolean) => {
    const lift = liftMarks(doc, marks);
    const base = copy ? doc : lift.base;
    const pixels = lift.pixels.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
    return { doc: paintPixels(base, pixels), base, pixels };
  };

  const moveBy = (dx: number, dy: number, copy: boolean, host: ToolHost<PixelDoc>, group?: string) => {
    const lift = shifted(host.doc(), dx, dy, copy);
    marks.lift = lift;
    marks.cells = markCells([...marks.cells.values()].map((c) => ({ x: c.x + dx, y: c.y + dy })));
    host.commit(lift.doc, group);
  };

  const clear = () => {
    marks.cells = new Map();
    marks.lift = null;
  };

  const tool: Tool<PixelDoc> = {
    cursor: "default",
    down(e, host) {
      const cell = cellAt(e.point);
      if (marks.cells.has(keyOf(cell))) {
        moving = { from: cell, dx: 0, dy: 0 };
      } else {
        clear();
        zone = [e.point];
      }
      host.redraw();
    },
    move(e, host, pressed) {
      if (!pressed) {
        const cursor = marks.cells.has(keyOf(cellAt(e.point))) ? "move" : "default";
        if (cursor === tool.cursor) return;
        tool.cursor = cursor;
        host.redraw();
      } else if (moving) {
        const cell = cellAt(e.point);
        const dx = cell.x - moving.from.x, dy = cell.y - moving.from.y;
        if (dx === moving.dx && dy === moving.dy) return;
        moving = { ...moving, dx, dy };
        host.preview(shifted(host.doc(), dx, dy, host.style().copy).doc);
      } else if (zone) {
        zone = area === "lasso" ? [...zone, e.point] : [zone[0], e.point];
        host.redraw();
      }
    },
    up(_, host) {
      if (moving && (moving.dx !== 0 || moving.dy !== 0)) {
        moveBy(moving.dx, moving.dy, host.style().copy, host);
      }
      if (zone && zone.length > 1) marks.cells = markCells(cellsIn(host.doc(), zone));
      moving = null;
      zone = null;
      host.redraw();
    },
    holds: (e) => marks.cells.has(keyOf(cellAt(e.point))),
    key(key, host, shift) {
      if (marks.cells.size === 0) return false;
      if (key === "Delete" || key === "Backspace") {
        const { base } = liftMarks(host.doc(), marks);
        clear();
        host.commit(base);
        host.redraw();
        return true;
      }
      const arrow = ARROWS[key];
      if (!arrow) return false;
      const step = shift ? 8 : 1;
      moveBy(arrow.x * step, arrow.y * step, false, host, "flechas");
      return true;
    },
    cancel(host) {
      const active = moving !== null || zone !== null || marks.cells.size > 0;
      if (!moving) clear(); // a medio mover: vuelve, pero sigue marcado
      moving = null;
      zone = null;
      host.preview(null);
      return active;
    },
    leave(host) {
      clear();
      tool.cursor = "default";
      moving = null;
      zone = null;
      host.preview(null);
    },
    drawOverlay(ctx, scale) {
      if (zone && area === "lasso") drawLasso(ctx, scale, zone);
      else if (zone) drawMarquee(ctx, scale, zoneRect(zone));

      const { dx, dy } = moving ?? { dx: 0, dy: 0 };
      ctx.fillStyle = "rgb(95 230 240 / 0.3)";
      for (const c of marks.cells.values()) ctx.fillRect(c.x + dx, c.y + dy, 1, 1);
    },
  };
  return tool;
}
