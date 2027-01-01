// El dibujo de Canvas y Vectorial: una lista de elementos, del fondo al frente.
// Aquí está lo que las herramientas necesitan saber de cada tipo de elemento.
import {
  boundsOf, distance, distanceToPolyline, growRect, inPolygon, inRect, rotatePoint,
  type Color, type Point, type Rect,
} from "@dottosora/core";
import type { Stroke } from "@dottosora/canvas";
import { arrowSize, type BezierNode, type Shape } from "@dottosora/vector";
import { boundsWithEffects, type Effect } from "./effects";
import { TEXT_LINE_HEIGHT } from "./text-font";
import { layoutText } from "./text-layout";
import type { TextSpan } from "./text-spans";

export { TEXT_LINE_HEIGHT };

type ElementBase = {
  id: string;
  /** Se ve, pero no se mueve ni se edita */
  locked?: boolean;
  hidden?: boolean;
  /** Los del mismo grupo se eligen y se mueven juntos */
  group?: string;
};

/** Los tienen las formas, los textos y las imágenes */
type WithEffects = { shadow?: Effect; glow?: Effect };

/** Giro en grados alrededor de su centro. Lo demás se gira moviendo sus puntos */
type Rotated = { rotation?: number };

export type StrokeElement = Stroke & ElementBase & {
  type: "stroke";
  /** Trazo de goma: borra lo que tiene debajo en vez de pintar */
  erase?: boolean;
  /** De una goma: ids de lo que estaba bloqueado al pasarla, que no borra */
  spares?: string[];
};
export type TextElement = ElementBase & Rotated & WithEffects & {
  type: "text";
  x: number;
  y: number;
  text: string;
  size: number;
  color: Color;
  /** Sin valor = VictorMono */
  font?: string;
  bold?: boolean;
  italic?: boolean;
  /** text lleva fórmulas en LaTeX (formula.ts) */
  latex?: boolean;
  /** Al llegar a este ancho salta de línea. Sin valor = solo donde se pulsó Intro */
  maxWidth?: number;
  /** Sin valor = a la izquierda */
  align?: "left" | "center" | "right";
  /** Alto de cada línea, en tamaños de letra. Sin valor = TEXT_LINE_HEIGHT */
  lineHeight?: number;
  /** Partes con otro color, grosor o tamaño. En una fórmula no cuentan */
  spans?: TextSpan[];
  opacity?: number;
};
/** Foto o imagen pegada */
export type ImageElement = ElementBase & Rotated & WithEffects & {
  type: "image";
  /** data:image/... */
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  flipX?: boolean;
  flipY?: boolean;
  /** Redondeo de las esquinas */
  radius?: number;
  /** La parte que se ve, de 0 a 1. Sin valor = entera */
  crop?: Rect;
  opacity?: number;
};
/** Zona rellenada con el bote. rings = contorno y huecos */
export type AreaElement = ElementBase & {
  type: "area";
  rings: Point[][];
  color: Color;
  opacity?: number;
};
/** Todas las formas menos "path": de un texto SVG suelto no se pueden mover los puntos */
export type ShapeElement = ElementBase & WithEffects &
  (
    | Extract<Shape, { type: "line" | "bezier" }>
    | (Extract<Shape, { type: "rect" | "ellipse" }> & Rotated)
  );
export type SceneElement = StrokeElement | TextElement | ImageElement | AreaElement | ShapeElement;
/** Los que se giran con un ángulo, sin mover sus puntos */
export type RotatedElement = Extract<
  SceneElement,
  { type: "rect" | "ellipse" | "text" | "image" }
>;
export const isRotated = (el: SceneElement): el is RotatedElement =>
  el.type === "rect" || el.type === "ellipse" || el.type === "text" || el.type === "image";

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

// ---------- Grupos ----------
/**
 * Los ids y todos los de su mismo grupo, sin mezclar bloqueados con libres: así
 * lo bloqueado no se cuela al elegir el resto.
 */
export function withGroups(doc: SceneDoc, ids: Iterable<string>): Set<string> {
  const out = new Set(ids);
  const keyOf = (el: SceneElement) => `${el.group} ${el.locked ?? false}`;
  const groups = new Set(doc.elements.filter((el) => el.group && out.has(el.id)).map(keyOf));
  for (const el of doc.elements) if (el.group && groups.has(keyOf(el))) out.add(el.id);
  return out;
}

/** Copias desplazadas. Los grupos copiados son grupos nuevos, no el original */
export function copyElements(elements: SceneElement[], dx: number, dy: number): SceneElement[] {
  const groups = new Map<string, string>();
  const groupOf = (old: string) => {
    if (!groups.has(old)) groups.set(old, newId());
    return groups.get(old);
  };
  const ids = new Map(elements.map((el) => [el.id, newId()]));
  return elements.map((el) => ({
    ...translate(el, dx, dy),
    id: ids.get(el.id)!,
    locked: false,
    // Las gomas copiadas respetan a las copias de lo que respetaban
    ...(el.type === "stroke" && el.spares && { spares: el.spares.map((id) => ids.get(id) ?? id) }),
    ...(el.group && { group: groupOf(el.group) }),
  }));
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

/** Centro sobre el que giran */
export function centerOf(el: RotatedElement): Point {
  if (el.type === "ellipse") return { x: el.cx, y: el.cy };
  const { width, height } = el.type === "text" ? layoutText(el) : el;
  return { x: el.x + width / 2, y: el.y + height / 2 };
}

/** Puntos que recorren el elemento */
export function outline(el: SceneElement): Point[] {
  const points = straightOutline(el);
  if (!isRotated(el) || !el.rotation) return points;
  const { rotation } = el;
  const center = centerOf(el);
  return points.map((p) => rotatePoint(p, center, rotation));
}

function straightOutline(el: SceneElement): Point[] {
  switch (el.type) {
    case "stroke":
      return el.points;
    case "area":
      return el.rings.flat();
    case "line":
      return [el.from, el.to];
    case "rect":
    case "image":
      return corners(el);
    case "text": {
      const { width, height } = layoutText(el);
      return corners({ x: el.x, y: el.y, width, height });
    }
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
  el.type === "text" || el.type === "area" || el.type === "image" ? 0 : el.type === "stroke" ? el.size : el.stroke ? el.strokeWidth : 0;

export function elementBounds(el: SceneElement): Rect {
  const bounds = boundsOf(outline(el)) ?? { x: 0, y: 0, width: 0, height: 0 };
  const arrow = el.type === "line" && el.arrow ? arrowSize(el.strokeWidth) / 2 : 0;
  return growRect(bounds, Math.max(thickness(el) / 2, arrow));
}

/** Lo que ocupa con su sombra y su brillo, que no cuentan para elegirlo ni moverlo */
export const paintedBounds = (el: SceneElement) => boundsWithEffects(el, elementBounds(el));

/**
 * ¿El punto toca el elemento? tolerance = margen extra, en px del dibujo.
 * inside = cuenta también el hueco de las formas sin relleno.
 */
export function hits(el: SceneElement, p: Point, tolerance: number, inside: boolean): boolean {
  if (el.hidden || (el.type === "stroke" && el.erase)) return false; // no se ve: no se elige
  const reach = thickness(el) / 2 + tolerance;
  if (!inRect(p, growRect(elementBounds(el), tolerance))) return false; // descarte rápido
  if (el.type === "text" || el.type === "image") return !el.rotation || inPolygon(p, outline(el));
  if (el.type === "area") return inRings(p, el.rings);

  const points = outline(el);
  const area =
    el.type === "rect" || el.type === "ellipse" || (el.type === "bezier" && el.closed);
  if (area && (inside || el.fill) && inPolygon(p, points)) return true;
  return distanceToPolyline(p, points) <= reach;
}

/** Dentro del contorno y fuera de los huecos */
const inRings = (p: Point, rings: Point[][]) =>
  rings.filter((ring) => inPolygon(p, ring)).length % 2 === 1;

function polygonArea(points: Point[]): number {
  let sum = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  });
  return sum / 2; // el signo dice hacia qué lado gira: los huecos restan
}

/** Superficie interior (sin el borde) si el punto cae dentro; null si no */
export function insideArea(el: SceneElement, p: Point): number | null {
  if (el.type === "area") {
    return inRings(p, el.rings)
      ? Math.abs(el.rings.reduce((sum, ring) => sum + polygonArea(ring), 0))
      : null;
  }
  const closed =
    el.type === "rect" || el.type === "ellipse" || (el.type === "bezier" && el.closed);
  if (!closed) return null;
  const points = outline(el);
  const border = thickness(el) / 2;
  if (!inPolygon(p, points) || (border > 0 && distanceToPolyline(p, points) <= border)) return null;
  const perimeter = points.reduce((sum, b, i) => (i ? sum + distance(points[i - 1], b) : 0), 0);
  return Math.abs(polygonArea(points)) - perimeter * border;
}

/**
 * El elemento de más arriba bajo el punto.
 * inside = como en hits · locked = cuenta también los bloqueados
 */
export function topElementAt(
  doc: SceneDoc,
  p: Point,
  tolerance: number,
  { inside = true, locked = false } = {},
) {
  return (
    doc.elements.findLast((el) => (locked || !el.locked) && hits(el, p, tolerance, inside)) ?? null
  );
}

// ---------- Cambios (devuelven un elemento nuevo) ----------
export function translate(el: SceneElement, dx: number, dy: number): SceneElement {
  const move = <P extends Point>(p: P): P => ({ ...p, x: p.x + dx, y: p.y + dy });
  switch (el.type) {
    case "stroke":
      return { ...el, points: el.points.map(move) };
    case "area":
      return { ...el, rings: el.rings.map((ring) => ring.map(move)) };
    case "line":
      return { ...el, from: move(el.from), to: move(el.to) };
    case "ellipse":
      return { ...el, cx: el.cx + dx, cy: el.cy + dy };
    case "rect":
    case "image":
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
    case "area":
      return { ...el, color };
    case "image":
      return el;
    case "line":
      return { ...el, stroke: color };
    default:
      // Un color liso sustituye al degradado
      return target === "fill" ? { ...el, fill: color, gradient: undefined } : { ...el, stroke: color };
  }
}

export function elementColor(el: SceneElement): Color | null {
  if (el.type === "image") return null;
  return el.type === "stroke" || el.type === "text" || el.type === "area"
    ? el.color
    : (el.fill ?? el.stroke);
}
