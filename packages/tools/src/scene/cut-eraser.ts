// Goma de Vectorial que borra solo por donde pasa: corta los trazos y las líneas
// en trozos. No tapa (como la de Canvas): cada trozo sigue siendo un elemento.
// Lo que tiene relleno, los textos y las imágenes no se pueden cortar: se quedan.
import { fillGaps } from "@dottosora/canvas";
import { distance, distanceToPolyline, growRect, rectFromPoints, rectsTouch, type Point } from "@dottosora/core";
import type { Tool, ToolHost, ToolPointer } from "../tool";
import { toCurve } from "./curve";
import { eraserReach } from "./element-eraser";
import { elementBounds, newId, outline, type SceneDoc, type SceneElement, type StrokeElement } from "./elements";

const lerp = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  ...(a.pressure !== undefined && b.pressure !== undefined && {
    pressure: a.pressure + (b.pressure - a.pressure) * t,
  }),
});

/** Los trozos de la línea que quedan fuera de la goma */
function piecesOf(points: Point[], erased: (p: Point) => boolean, step: number): Point[][] {
  const pieces: Point[][] = [];
  let piece: Point[] | null = null;
  let last = points[0];
  const visit = (p: Point, corner: boolean) => {
    if (erased(p)) {
      // Hasta el último punto que se salva
      if (piece && piece.at(-1) !== last) piece.push(last);
      piece = null;
    } else if (!piece) pieces.push((piece = [p]));
    else if (corner) piece.push(p);
    last = p;
  };
  visit(points[0], true);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const parts = Math.max(1, Math.ceil(distance(a, b) / step));
    for (let n = 1; n < parts; n++) visit(lerp(a, b, n / parts), false);
    visit(b, true);
  }
  return pieces;
}

const lengthOf = (points: Point[]) =>
  points.reduce((sum, p, i) => (i ? sum + distance(points[i - 1], p) : 0), 0);

/** El elemento como trazo que se puede cortar; null = no se puede */
function asStroke(el: SceneElement): StrokeElement | null {
  if (el.type === "stroke") {
    if (el.erase) return null;
    // Los puntos de la curva que se ve: si no, el corte la enderezaría.
    // Sin presión (dibujos antiguos), el grosor sale de su separación: no se tocan
    const smooth = el.points.length > 1 && el.points.every((p) => p.pressure !== undefined);
    return smooth ? { ...el, points: fillGaps(el.points, Math.max(0.5, el.size / 3)) } : el;
  }
  if (el.type === "text" || el.type === "image" || el.type === "area") return null;
  if (el.shadow || el.glow) return null; // un trazo no los tiene: los perdería
  if (el.fill || !el.stroke || el.dash || (el.type === "line" && el.arrow)) return null;
  const corners = outline(toCurve(el) ?? el);
  const step = Math.max(0.5, el.strokeWidth / 3);
  const points = corners.flatMap((b, i) => {
    if (i === 0) return [{ ...b, pressure: 0.5 }];
    const parts = Math.max(1, Math.ceil(distance(corners[i - 1], b) / step));
    return Array.from({ length: parts }, (_, n) => ({ ...lerp(corners[i - 1], b, (n + 1) / parts), pressure: 0.5 }));
  });
  const { id, locked, hidden, group, stroke, strokeWidth, opacity } = el;
  return {
    id, locked, hidden, group, opacity,
    type: "stroke",
    points,
    color: stroke,
    size: strokeWidth,
    // Grosor fijo y sin suavizar: se redondearían las esquinas
    feel: { thinning: 0, taper: 0, streamline: 0, smoothing: 0.1 },
  };
}

/** Lo que queda del elemento al pasar la goma de from a to. El mismo, si no lo toca */
export function cutElement(el: SceneElement, from: Point, to: Point, reach: number): SceneElement[] {
  if (el.hidden || el.locked) return [el];
  if (!rectsTouch(elementBounds(el), growRect(rectFromPoints(from, to), reach))) return [el];
  const stroke = asStroke(el);
  if (!stroke) return [el];
  // Contando su grosor: la punta redonda del trozo no se mete en lo borrado
  const near = reach + stroke.size / 2;
  let touched = false;
  const erased = (p: Point) => {
    const inside = distanceToPolyline(p, [from, to]) < near;
    touched ||= inside;
    return inside;
  };
  const pieces = piecesOf(stroke.points, erased, Math.max(0.25, near / 12));
  if (!touched) return [el];

  const { points } = stroke;
  return pieces
    // Restos más cortos que el grosor: quedarían puntos sueltos
    .filter((piece) => lengthOf(piece) > stroke.size / 2)
    .map((piece, i) => ({
      ...stroke,
      id: i === 0 ? el.id : newId(),
      points: piece.map((p) => ({ ...p, x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 })),
      cut: {
        start: piece[0] !== points[0] || stroke.cut?.start,
        end: piece.at(-1) !== points.at(-1) || stroke.cut?.end,
      },
    }));
}

export function createCutEraserTool(): Tool<SceneDoc> {
  /** El dibujo con lo borrado hasta ahora; null = no se está borrando */
  let doc: SceneDoc | null = null;
  let last: Point | null = null;

  const erase = (e: ToolPointer, host: ToolHost<SceneDoc>) => {
    if (!doc) return;
    const from = last ?? e.point;
    const reach = eraserReach(host.style().size, e.scale);
    const before = doc.elements;
    const elements = before.flatMap((el) => cutElement(el, from, e.point, reach));
    if (elements.length !== before.length || elements.some((el, i) => el !== before[i])) {
      doc = { ...doc, elements };
    }
    last = e.point;
    host.preview(doc);
  };
  const reset = () => {
    doc = null;
    last = null;
  };

  return {
    cursor: "crosshair",
    down(e, host) {
      doc = host.doc();
      last = null;
      erase(e, host);
    },
    move: erase,
    up(_, host) {
      if (doc) host.commit(doc);
      reset();
    },
    cancel(host) {
      const active = doc !== null;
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
