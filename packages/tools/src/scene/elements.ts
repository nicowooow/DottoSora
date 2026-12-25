// El dibujo de Canvas y Vectorial: una lista de elementos, del fondo al frente.
// Aquí está lo que las herramientas necesitan saber de cada tipo de elemento.
import {
  boundsOf, distanceToPolyline, growRect, inPolygon, inRect,
  type Color, type Point, type Rect,
} from "@dottosora/core";
import type { Stroke } from "@dottosora/canvas";
import type { BezierNode, Shape } from "@dottosora/vector";

export type StrokeElement = Stroke & {
  id: string;
  type: "stroke";
  /** Trazo de goma: borra lo que tiene debajo en vez de pintar */
  erase?: boolean;
};
export type TextElement = {
  id: string;
  type: "text";
  x: number;
  y: number;
  text: string;
  size: number;
  color: Color;
  /** Sin valor = VictorMono */
  font?: string;
  opacity?: number;
};
/** Todas las formas menos "path": de un texto SVG suelto no se pueden mover los puntos */
export type ShapeElement = Exclude<Shape, { type: "path" }> & { id: string };
export type SceneElement = StrokeElement | TextElement | ShapeElement;

export type SceneDoc = { elements: SceneElement[]; background: Color };

export const newId = () => crypto.randomUUID();

export const addElement = (doc: SceneDoc, element: SceneElement): SceneDoc => ({
  ...doc,
  elements: [...doc.elements, element],
});

export const replaceElement = (doc: SceneDoc, element: SceneElement): SceneDoc => ({
  ...doc,
  elements: doc.elements.map((e) => (e.id === element.id ? element : e)),
});

export const removeElements = (doc: SceneDoc, ids: Set<string>): SceneDoc =>
  doc.elements.some((e) => ids.has(e.id))
    ? { ...doc, elements: doc.elements.filter((e) => !ids.has(e.id)) }
    : doc;

// ---------- Texto ----------
export const TEXT_LINE_HEIGHT = 1.2;
export const textFont = (el: Pick<TextElement, "size" | "font">) =>
  `${el.size}px ${el.font ?? "VictorMono"}, monospace`;

let measurer: CanvasRenderingContext2D | null = null;
function textSize(el: TextElement) {
  measurer ??= document.createElement("canvas").getContext("2d")!;
  measurer.font = textFont(el);
  const lines = el.text.split("\n");
  return {
    width: Math.max(...lines.map((line) => measurer!.measureText(line).width)),
    height: lines.length * el.size * TEXT_LINE_HEIGHT,
  };
}

// ---------- Contorno ----------
/** Curva → puntos, para medirla y saber si se ha pulsado */
function flattenBezier(nodes: BezierNode[], closed: boolean): Point[] {
  if (nodes.length === 0) return [];
  const points: Point[] = [nodes[0].point];
  const steps = 16;
  const last = closed ? nodes.length : nodes.length - 1;
  for (let i = 0; i < last; i++) {
    const a = nodes[i], b = nodes[(i + 1) % nodes.length];
    const p0 = a.point, p1 = a.out ?? a.point, p2 = b.in ?? b.point, p3 = b.point;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, u = 1 - t;
      const mix = (k: "x" | "y") =>
        u ** 3 * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t ** 3 * p3[k];
      points.push({ x: mix("x"), y: mix("y") });
    }
  }
  return points;
}

const corners = (r: Rect): Point[] => [
  { x: r.x, y: r.y },
  { x: r.x + r.width, y: r.y },
  { x: r.x + r.width, y: r.y + r.height },
  { x: r.x, y: r.y + r.height },
  { x: r.x, y: r.y },
];

/** Puntos que recorren el elemento */
export function outline(el: SceneElement): Point[] {
  switch (el.type) {
    case "stroke":
      return el.points;
    case "line":
      return [el.from, el.to];
    case "rect":
      return corners(el);
    case "text":
      return corners({ x: el.x, y: el.y, ...textSize(el) });
    case "bezier":
      return flattenBezier(el.nodes, el.closed);
    case "ellipse":
      return Array.from({ length: 49 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        return { x: el.cx + Math.cos(a) * el.rx, y: el.cy + Math.sin(a) * el.ry };
      });
  }
}

const thickness = (el: SceneElement) =>
  el.type === "text" ? 0 : el.type === "stroke" ? el.size : el.stroke ? el.strokeWidth : 0;

export function elementBounds(el: SceneElement): Rect {
  const bounds = boundsOf(outline(el)) ?? { x: 0, y: 0, width: 0, height: 0 };
  return growRect(bounds, thickness(el) / 2);
}

/**
 * ¿El punto toca el elemento? tolerance = margen extra, en px del dibujo.
 * inside = cuenta también el hueco de las formas sin relleno.
 */
export function hits(el: SceneElement, p: Point, tolerance: number, inside: boolean): boolean {
  if (el.type === "stroke" && el.erase) return false; // la goma no se ve: no se elige
  const reach = thickness(el) / 2 + tolerance;
  if (!inRect(p, growRect(elementBounds(el), tolerance))) return false; // descarte rápido
  if (el.type === "text") return true;

  const points = outline(el);
  const area =
    el.type === "rect" || el.type === "ellipse" || (el.type === "bezier" && el.closed);
  if (area && (inside || el.fill) && inPolygon(p, points)) return true;
  return distanceToPolyline(p, points) <= reach;
}

/** El elemento de más arriba bajo el punto */
export function topElementAt(doc: SceneDoc, p: Point, tolerance: number, inside = true) {
  return doc.elements.findLast((el) => hits(el, p, tolerance, inside)) ?? null;
}

// ---------- Cambios (devuelven un elemento nuevo) ----------
export function translate(el: SceneElement, dx: number, dy: number): SceneElement {
  const move = <P extends Point>(p: P): P => ({ ...p, x: p.x + dx, y: p.y + dy });
  switch (el.type) {
    case "stroke":
      return { ...el, points: el.points.map(move) };
    case "line":
      return { ...el, from: move(el.from), to: move(el.to) };
    case "ellipse":
      return { ...el, cx: el.cx + dx, cy: el.cy + dy };
    case "rect":
    case "text":
      return move(el);
    case "bezier":
      return {
        ...el,
        nodes: el.nodes.map((n) => ({
          point: move(n.point),
          in: n.in && move(n.in),
          out: n.out && move(n.out),
        })),
      };
  }
}

/** Bote de pintura: rellena las formas (o pinta su borde) y recolorea lo demás */
export function paintElement(
  el: SceneElement,
  color: Color,
  target: "fill" | "stroke",
): SceneElement {
  switch (el.type) {
    case "stroke":
    case "text":
      return { ...el, color };
    case "line":
      return { ...el, stroke: color };
    default:
      return { ...el, [target]: color };
  }
}

export function elementColor(el: SceneElement): Color | null {
  return el.type === "stroke" || el.type === "text" ? el.color : (el.fill ?? el.stroke);
}
