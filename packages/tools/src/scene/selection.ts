// Seleccionar (rectángulo) y Lazo (forma libre): eligen, mueven, escalan y giran.
// Solo cambia cómo se marca la zona.
//   lo bloqueado solo se elige con un clic suelto: ni al marcar una zona ni con Shift
//   clic = elegir · Shift = añadir/quitar · arrastrar = mover · Supr = borrar
//   flechas = mover 1 px (con Shift, 10)
//   cuadraditos de las esquinas = escalar (Shift = con/sin proporción)
//   cuadraditos de los lados = estirar
//   círculo de arriba = girar (Shift = de 15 en 15 grados)
import {
  boundsOf, distance, inPolygon, inRect, rectFromPoints, rectsTouch, unionRects,
  type Point, type Rect, type Size,
} from "@dottosora/core";
import { drawGuide, drawHandle, drawLasso, drawMarquee, drawRotateHandle } from "../shared/overlay";
import type { Tool, ToolHost, ToolPointer } from "../tool";
import {
  copyElements, elementBounds, outline, removeElements, topElementAt, translate, withGroups,
  type SceneDoc, type SceneElement,
} from "./elements";
import type { Selection } from "./objects";
import { snapTargets, snapTo, type SnapGuide, type SnapTargets } from "./snap";
import { rotateElement, scaleElement } from "./transform";

/** Tirador del borde: -1 = izquierda/arriba, 0 = centro, 1 = derecha/abajo */
type Grip = { x: -1 | 0 | 1; y: -1 | 0 | 1; cursor: string };
const GRIPS: Grip[] = [
  { x: -1, y: -1, cursor: "nwse-resize" }, { x: 1, y: 1, cursor: "nwse-resize" },
  { x: 1, y: -1, cursor: "nesw-resize" }, { x: -1, y: 1, cursor: "nesw-resize" },
  { x: -1, y: 0, cursor: "ew-resize" }, { x: 1, y: 0, cursor: "ew-resize" },
  { x: 0, y: -1, cursor: "ns-resize" }, { x: 0, y: 1, cursor: "ns-resize" },
];
/** Distancia del círculo de girar al borde, en px de pantalla */
const ROTATE_GAP = 24;

const gripPoint = (b: Rect, g: Pick<Grip, "x" | "y">): Point => ({
  x: b.x + (b.width * (g.x + 1)) / 2,
  y: b.y + (b.height * (g.y + 1)) / 2,
});
const rotatePointOf = (b: Rect, scale: number): Point => ({
  x: b.x + b.width / 2,
  y: b.y - ROTATE_GAP / scale,
});

type Drag =
  | { kind: "move"; from: Point; copy: boolean; bounds: Rect; targets: SnapTargets | null }
  | { kind: "scale"; from: Point; grip: Grip; bounds: Rect }
  | { kind: "rotate"; from: Point; center: Point };

export function createSelectionTool(
  area: "rect" | "lasso",
  selection: Selection,
  sheet: Size | null,
): Tool<SceneDoc> {
  let drag: Drag | null = null;
  let dragged = false;
  let zone: Point[] | null = null; // lo que se va marcando
  /** Lo bloqueado que se pulsó: se elige solo si se suelta sin arrastrar */
  let lockedHit: { id: string; at: Point } | null = null;
  let guides: SnapGuide[] = []; // a qué se ha pegado lo que se mueve

  const chosen = (doc: SceneDoc) => doc.elements.filter((e) => selection.ids.has(e.id));
  const boundsIn = (doc: SceneDoc) => unionRects(chosen(doc).map(elementBounds));
  const allLocked = (doc: SceneDoc) => chosen(doc).every((e) => e.locked);

  const mapChosen = (doc: SceneDoc, fn: (el: SceneElement) => SceneElement): SceneDoc => ({
    ...doc,
    elements: doc.elements.map((e) => (selection.ids.has(e.id) && !e.locked ? fn(e) : e)),
  });

  /** El tirador bajo el puntero, si lo hay */
  const gripAt = (e: ToolPointer, doc: SceneDoc): Grip | "rotate" | null => {
    const bounds = boundsIn(doc);
    if (!bounds || allLocked(doc)) return null;
    const near = 8 / e.scale;
    if (distance(e.point, rotatePointOf(bounds, e.scale)) < near) return "rotate";
    return visibleGrips(bounds, e.scale).find((g) => distance(e.point, gripPoint(bounds, g)) < near) ?? null;
  };

  /** Sobre lo elegido, y se puede mover */
  const onChosen = (e: ToolPointer, doc: SceneDoc) => {
    const bounds = boundsIn(doc);
    return bounds !== null && !allLocked(doc) && inRect(e.point, bounds);
  };

  /** El dibujo con el arrastre aplicado, y los elementos copiados */
  const apply = (e: ToolPointer, host: ToolHost<SceneDoc>): { doc: SceneDoc; added: SceneElement[] } => {
    const doc = host.doc();
    const none: SceneElement[] = [];
    if (!drag) return { doc, added: none };
    let dx = e.point.x - drag.from.x, dy = e.point.y - drag.from.y;

    if (drag.kind === "move") {
      if (drag.targets) {
        const { bounds, targets } = drag;
        const snap = snapTo({ ...bounds, x: bounds.x + dx, y: bounds.y + dy }, targets, 6 / e.scale);
        dx += snap.x;
        dy += snap.y;
        guides = snap.guides;
      }
      if (!drag.copy) return { doc: mapChosen(doc, (el) => translate(el, dx, dy)), added: none };
      const added = copyElements(chosen(doc), dx, dy);
      return { doc: { ...doc, elements: [...doc.elements, ...added] }, added };
    }
    if (drag.kind === "rotate") {
      const { center, from } = drag;
      const angle = (p: Point) => (Math.atan2(p.y - center.y, p.x - center.x) * 180) / Math.PI;
      let degrees = angle(e.point) - angle(from);
      if (e.shift) degrees = Math.round(degrees / 15) * 15;
      return { doc: mapChosen(doc, (el) => rotateElement(el, center, degrees)), added: none };
    }
    const { grip, bounds } = drag;
    // El lado opuesto al que se arrastra no se mueve
    const anchor = gripPoint(bounds, { x: -grip.x as Grip["x"], y: -grip.y as Grip["y"] });
    const factor = (side: number, length: number, by: number) =>
      side === 0 || length === 0 ? 1 : Math.max(0.01, (length + side * by) / length);
    let sx = factor(grip.x, bounds.width, dx);
    let sy = factor(grip.y, bounds.height, dy);
    // Desde una esquina se guarda la proporción; desde un lado se estira
    if (grip.x !== 0 && grip.y !== 0 && host.style().keepRatio !== e.shift) {
      sx = sy = Math.max(sx, sy);
    }
    return { doc: mapChosen(doc, (el) => scaleElement(el, anchor, sx, sy)), added: none };
  };

  const inZone = (el: SceneElement, points: Point[], contain: boolean) => {
    if (el.hidden || el.locked || (el.type === "stroke" && el.erase)) return false;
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

  const tool: Tool<SceneDoc> = {
    cursor: "default",
    down(e, host) {
      const doc = host.doc();
      dragged = false;
      lockedHit = null;

      const grip = gripAt(e, doc);
      if (grip) {
        const bounds = boundsIn(doc)!;
        drag =
          grip === "rotate"
            ? { kind: "rotate", from: e.point, center: gripPoint(bounds, { x: 0, y: 0 }) }
            : { kind: "scale", from: e.point, grip, bounds };
        return;
      }

      // Lo bloqueado también se elige: si no, no se podría desbloquear
      const hit = topElementAt(doc, e.point, 6 / e.scale, { locked: true });
      if (hit && !hit.locked && e.shift) {
        const next = new Set(chosen(doc).filter((el) => !el.locked).map((el) => el.id));
        const remove = next.has(hit.id);
        for (const id of withGroups(doc, [hit.id])) remove ? next.delete(id) : next.add(id);
        selection.ids = next;
        host.redraw();
        return;
      }
      const onSelection = onChosen(e, doc);
      const free = hit && !hit.locked;
      if (!onSelection && free) selection.ids = withGroups(doc, [hit.id]);

      if (onSelection || free) {
        const { copy, snap } = host.style();
        const others = doc.elements.filter((el) => !el.hidden && !selection.ids.has(el.id));
        drag = {
          kind: "move",
          from: e.point,
          copy,
          bounds: boundsIn(doc)!,
          targets: snap ? snapTargets(others, sheet) : null,
        };
      } else {
        // Encima de lo bloqueado también se puede empezar a marcar una zona
        if (hit && !e.shift) lockedHit = { id: hit.id, at: e.point };
        if (!e.shift) selection.ids = new Set();
        zone = [e.point, e.point];
      }
      host.redraw();
    },
    move(e, host, pressed) {
      if (drag) {
        dragged ||= distance(drag.from, e.point) > 0;
        if (dragged) host.preview(apply(e, host).doc);
      } else if (zone) {
        if (lockedHit && distance(lockedHit.at, e.point) > 4 / e.scale) lockedHit = null;
        zone = area === "lasso" ? [...zone, e.point] : [zone[0], e.point];
        host.redraw();
      } else if (!pressed) {
        const grip = gripAt(e, host.doc());
        const cursor =
          grip === "rotate" ? "rotate" : grip ? grip.cursor : onChosen(e, host.doc()) ? "move" : "default";
        if (cursor !== tool.cursor) {
          tool.cursor = cursor;
          host.redraw();
        }
      }
    },
    up(e, host) {
      if (drag && dragged) {
        const { doc, added } = apply(e, host);
        host.commit(doc);
        // Sigue elegida la copia
        if (added.length > 0) selection.ids = new Set(added.map((el) => el.id));
      }
      if (lockedHit) {
        selection.ids = withGroups(host.doc(), [lockedHit.id]);
      } else if (zone) {
        const points = zone;
        const { contain } = host.style();
        const found = host.doc().elements.filter((el) => inZone(el, points, contain));
        selection.ids = withGroups(host.doc(), [
          ...chosen(host.doc()).filter((el) => !el.locked || found.length === 0).map((el) => el.id),
          ...found.map((el) => el.id),
        ]);
      }
      lockedHit = null;
      drag = null;
      zone = null;
      guides = [];
      host.redraw();
    },
    holds: (e, host) => onChosen(e, host.doc()) || gripAt(e, host.doc()) !== null,
    key(key, host, shift) {
      const doc = host.doc();
      if (selection.ids.size === 0 || allLocked(doc)) return false;
      if (key === "Delete" || key === "Backspace") {
        const gone = new Set(chosen(doc).filter((el) => !el.locked).map((el) => el.id));
        host.commit(removeElements(doc, gone));
        selection.ids = new Set([...selection.ids].filter((id) => !gone.has(id)));
        host.redraw();
        return true;
      }
      const arrow = ARROWS[key];
      if (!arrow) return false;
      const step = shift ? 10 : 1;
      host.commit(mapChosen(doc, (el) => translate(el, arrow.x * step, arrow.y * step)), "flechas");
      return true;
    },
    cancel(host) {
      lockedHit = null;
      const active = drag !== null || zone !== null || selection.ids.size > 0;
      // A medio arrastrar: vuelve a su sitio pero sigue seleccionado
      if (!drag) selection.ids = new Set();
      drag = null;
      zone = null;
      guides = [];
      host.preview(null);
      return active;
    },
    leave(host) {
      lockedHit = null;
      selection.ids = new Set();
      drag = null;
      zone = null;
      guides = [];
      tool.cursor = "default";
      host.preview(null);
    },
    drawOverlay(ctx, scale, host) {
      if (zone) {
        if (area === "lasso") drawLasso(ctx, scale, zone);
        else drawMarquee(ctx, scale, boundsOf(zone)!);
      }
      const doc = host.shown();
      const bounds = boundsIn(doc);
      if (!bounds) return;
      drawMarquee(ctx, scale, bounds);
      for (const guide of guides) drawGuide(ctx, scale, guide.axis, guide.at);
      if (allLocked(doc) || drag) return;
      for (const grip of visibleGrips(bounds, scale)) drawHandle(ctx, scale, gripPoint(bounds, grip));
      drawRotateHandle(ctx, scale, rotatePointOf(bounds, scale));
    },
  };
  return tool;
}

const ARROWS: Record<string, Point | undefined> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** En algo muy pequeño solo las esquinas: los de los lados taparían el elemento */
const visibleGrips = (b: Rect, scale: number) =>
  GRIPS.filter(
    (g) =>
      (g.x !== 0 || b.width * scale > 40) && (g.y !== 0 || b.height * scale > 40),
  );
