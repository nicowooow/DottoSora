// Seleccionar (rectángulo) y Lazo (forma libre): eligen, mueven y borran.
// Solo cambia cómo se marca la zona.
//   clic = elegir · Shift = añadir/quitar · arrastrar = mover · Supr = borrar
import {
  boundsOf, inPolygon, inRect, rectFromPoints, rectsTouch, unionRects,
  type Point,
} from "@dottosora/core";
import { drawLasso, drawMarquee } from "../shared/overlay";
import type { Tool } from "../tool";
import {
  elementBounds, newId, outline, removeElements, topElementAt, translate,
  type SceneDoc, type SceneElement,
} from "./elements";

export function createSelectionTool(area: "rect" | "lasso"): Tool<SceneDoc> {
  let selected = new Set<string>();
  let moving: { from: Point; dx: number; dy: number } | null = null;
  let zone: Point[] | null = null; // lo que se va marcando

  const chosen = (doc: SceneDoc) => doc.elements.filter((e) => selected.has(e.id));

  const moved = (doc: SceneDoc, dx: number, dy: number): SceneDoc => ({
    ...doc,
    elements: doc.elements.map((e) => (selected.has(e.id) ? translate(e, dx, dy) : e)),
  });

  const copies = (doc: SceneDoc, dx: number, dy: number) =>
    chosen(doc).map((e) => ({ ...translate(e, dx, dy), id: newId() }));

  const inZone = (el: SceneElement, points: Point[], contain: boolean) => {
    if (el.type === "stroke" && el.erase) return false;
    if (area === "lasso") {
      const inside = (p: Point) => inPolygon(p, points);
      return contain ? outline(el).every(inside) : outline(el).some(inside);
    }
    const zoneRect = rectFromPoints(points[0], points[1]);
    const b = elementBounds(el);
    return contain
      ? inRect(b, zoneRect) && inRect({ x: b.x + b.width, y: b.y + b.height }, zoneRect)
      : rectsTouch(b, zoneRect);
  };

  return {
    cursor: "default",
    down(e, host) {
      const doc = host.doc();
      const hit = topElementAt(doc, e.point, 6 / e.scale);

      if (hit && e.shift) {
        const next = new Set(selected);
        if (!next.delete(hit.id)) next.add(hit.id);
        selected = next;
        host.redraw();
        return;
      }
      const bounds = unionRects(chosen(doc).map(elementBounds));
      const onSelection = bounds !== null && inRect(e.point, bounds);
      if (!onSelection && hit) selected = new Set([hit.id]);

      if (onSelection || hit) {
        moving = { from: e.point, dx: 0, dy: 0 };
      } else {
        if (!e.shift) selected = new Set();
        zone = [e.point, e.point];
      }
      host.redraw();
    },
    move(e, host) {
      if (moving) {
        moving.dx = e.point.x - moving.from.x;
        moving.dy = e.point.y - moving.from.y;
        const doc = host.doc();
        const { dx, dy } = moving;
        host.preview(
          host.style().copy
            ? { ...doc, elements: [...doc.elements, ...copies(doc, dx, dy)] }
            : moved(doc, dx, dy),
        );
      } else if (zone) {
        zone = area === "lasso" ? [...zone, e.point] : [zone[0], e.point];
        host.redraw();
      }
    },
    up(_, host) {
      if (moving && (moving.dx !== 0 || moving.dy !== 0)) {
        const doc = host.doc();
        if (host.style().copy) {
          const added = copies(doc, moving.dx, moving.dy);
          host.commit({ ...doc, elements: [...doc.elements, ...added] });
          selected = new Set(added.map((e) => e.id)); // sigue elegida la copia
        } else {
          host.commit(moved(doc, moving.dx, moving.dy));
        }
      }
      if (zone) {
        const points = zone;
        const { contain } = host.style();
        const found = host.doc().elements.filter((el) => inZone(el, points, contain));
        selected = new Set([...selected, ...found.map((el) => el.id)]);
      }
      moving = null;
      zone = null;
      host.redraw();
    },
    key(key, host) {
      if ((key !== "Delete" && key !== "Backspace") || selected.size === 0) return false;
      host.commit(removeElements(host.doc(), selected));
      selected = new Set();
      return true;
    },
    cancel(host) {
      const active = moving !== null || zone !== null || selected.size > 0;
      // A medio mover: vuelve a su sitio pero sigue seleccionado
      if (!moving) selected = new Set();
      moving = null;
      zone = null;
      host.preview(null);
      return active;
    },
    leave(host) {
      selected = new Set();
      moving = null;
      zone = null;
      host.preview(null);
    },
    drawOverlay(ctx, scale, host) {
      if (zone) {
        if (area === "lasso") drawLasso(ctx, scale, zone);
        else drawMarquee(ctx, scale, boundsOf(zone)!);
      }
      const bounds = unionRects(chosen(host.doc()).map(elementBounds));
      if (!bounds) return;
      const { dx, dy } = moving ?? { dx: 0, dy: 0 };
      drawMarquee(ctx, scale, { ...bounds, x: bounds.x + dx, y: bounds.y + dy });
    },
  };
}
