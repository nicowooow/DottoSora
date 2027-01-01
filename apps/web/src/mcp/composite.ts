// Lo que la IA pide de una vez y son varios elementos: gráfica, puntos, título, tarjeta
// y piezas guardadas. Cada uno queda agrupado: se elige y se mueve entero.
import { unionRects, type Point } from "@dottosora/core";
import {
  copyElements, elementBounds, loadFormulas, scaleElement, translate, type SceneElement,
} from "@dottosora/tools";
import { findPiece } from "./pieces";
import { loadTextFonts } from "@/project/paint-project";
import type { Mode } from "@/project/types";
import { ToolError } from "./app";
import { compileFn } from "./math-fn";
import { autoRange, curvePieces, ticksOf } from "./plot";
import { ALIGNS, ELEMENT_TYPES, shapeStyle, toElements } from "./to-element";
import { color, list, num, object, oneOf, optionalNum, text, type Args } from "./values";

export const COMPOSITE_TYPES = ["plot", "points", "heading", "card", "piece"] as const;
export const DRAW_TYPES = [...ELEMENT_TYPES, ...COMPOSITE_TYPES] as const;

/** defaults = lo que vale para todos, salvo lo que diga cada uno */
export async function toDrawn(value: unknown, defaults: Args, mode: Mode): Promise<SceneElement[]> {
  const a = { ...defaults, ...object(value, "elements") };
  const type = oneOf(a, "type", DRAW_TYPES);
  const make = {
    plot, heading, card, piece,
    points: (a: Args) => dots(pairs(a), a, "color"),
  };
  if (!(type in make)) return toElements(a, mode);
  const elements = await make[type as keyof typeof make](a, mode);
  // Una pieza puede ser una sola cosa: no hace falta grupo
  if (elements.length < 2) return elements;
  const group = crypto.randomUUID();
  return elements.map((el) => ({ ...el, group }));
}

const pairs = (a: Args): Point[] =>
  list(a, "points", 5000).map((p) => {
    if (!Array.isArray(p)) throw new ToolError("Cada punto de «points» es [x, y].");
    const values = { x: p[0], y: p[1] };
    return { x: num(values, "x"), y: num(values, "y") };
  });

/** Un texto con la letra que pide el conjunto. Ya se puede medir */
async function words(a: Args, own: Args, mode: Mode) {
  const [el] = toElements({
    type: "text", x: 0, y: 0, color: a.color, font: a.font, italic: a.italic, opacity: a.opacity, size: a.size, ...own,
  }, mode);
  if (el.type === "text" && el.latex) await loadFormulas();
  await loadTextFonts([el]);
  const { width, height } = elementBounds(el);
  return { el, width, height };
}

// ---------- Puntos ----------

/** Todos en un solo elemento. Los que se pisan van en otro: juntos, se taparían */
function dots(points: Point[], a: Args, paint: "color" | "stroke"): SceneElement[] {
  const radius = optionalNum(a, "radius", 0.1, 1000) ?? 5;
  const fill = color(a[paint] ?? a.color, paint);
  const opacity = optionalNum(a, "opacity", 0, 1);
  const sides = Math.max(16, Math.min(64, Math.round(radius * 4)));
  const parts: Point[][] = [];
  for (const p of new Map(points.map((p) => [`${p.x},${p.y}`, p])).values()) {
    const free = parts.find((part) => part.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= radius * 2));
    if (free) free.push(p);
    else parts.push([p]);
  }
  return parts.map((part) => ({
    id: crypto.randomUUID(),
    type: "area",
    color: fill,
    opacity,
    rings: part.map((p) => Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      return { x: p.x + Math.cos(angle) * radius, y: p.y + Math.sin(angle) * radius };
    })),
  }));
}

// ---------- Gráfica ----------

function readRange(a: Args, name: string): [number, number] | null {
  if (a[name] == null) return null;
  const [from, to] = list(a, name, 2);
  const range = { desde: from, hasta: to };
  const ends: [number, number] = [num(range, "desde"), num(range, "hasta")];
  if (ends[0] >= ends[1]) throw new ToolError(`«${name}» es [menor, mayor].`);
  return ends;
}

const numberLabel = (n: number) => String(n).replace(".", ",").replace("-", "−");

async function plot(a: Args, mode: Mode): Promise<SceneElement[]> {
  const x = num(a, "x"), y = num(a, "y");
  const width = num(a, "width", 10), height = num(a, "height", 10);
  const fn = a.fn == null ? null : compileFn(text(a, "fn"));
  const marked = a.points == null ? [] : pairs(a);
  if (!fn && marked.length === 0) throw new ToolError("A «plot» le falta «fn» o «points».");
  const xs = readRange(a, "xRange") ?? [-10, 10];
  const ys = readRange(a, "yRange") ?? autoRange(fn, xs, marked);
  const toX = (v: number) => x + ((v - xs[0]) / (xs[1] - xs[0])) * width;
  const toY = (v: number) => y + height - ((v - ys[0]) / (ys[1] - ys[0])) * height;
  const ink = color(a.color, "color");
  const size = optionalNum(a, "size", 1, 2000) ?? 18;
  const opacity = a.opacity;
  const out: SceneElement[] = [];
  const line = (from: Point, to: Point, look: Args = {}) =>
    out.push(...toElements({
      type: "line", x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: ink, strokeWidth: 2, opacity, ...look,
    }, mode));

  if (a.axes !== false) {
    // Los ejes pasan por el 0; si no se ve, por el borde más cercano
    const axisX = toX(Math.max(xs[0], Math.min(xs[1], 0))), axisY = toY(Math.max(ys[0], Math.min(ys[1], 0)));
    const isOrigin = xs[0] <= 0 && xs[1] >= 0 && ys[0] <= 0 && ys[1] >= 0;
    // Sitio para los números, y sin pisar la punta de las flechas
    const across = ticksOf(xs, Math.min(12, width / (size * 3))).filter((v) => toX(v) < x + width - size * 0.7);
    const up = ticksOf(ys, Math.min(12, height / (size * 2.2))).filter((v) => toY(v) > y + size * 0.7);
    if (a.grid === true) {
      const faint = { strokeWidth: 1, opacity: 0.2 };
      for (const v of across) line({ x: toX(v), y }, { x: toX(v), y: y + height }, faint);
      for (const v of up) line({ x, y: toY(v) }, { x: x + width, y: toY(v) }, faint);
    }
    line({ x, y: axisY }, { x: x + width, y: axisY }, { arrow: "end" });
    line({ x: axisX, y: y + height }, { x: axisX, y }, { arrow: "end" });
    if (a.ticks !== false) {
      const half = size * 0.2;
      for (const v of across) {
        if (isOrigin && v === 0) continue;
        line({ x: toX(v), y: axisY - half }, { x: toX(v), y: axisY + half });
        const label = await words(a, { text: numberLabel(v), size }, mode);
        out.push(translate(label.el, toX(v) - label.width / 2, axisY + half * 1.5));
      }
      for (const v of up) {
        if (isOrigin && v === 0) continue;
        line({ x: axisX - half, y: toY(v) }, { x: axisX + half, y: toY(v) });
        const label = await words(a, { text: numberLabel(v), size }, mode);
        out.push(translate(label.el, axisX - half * 2 - label.width, toY(v) - label.height / 2));
      }
    }
  }
  if (fn) {
    const style = {
      type: "plot", stroke: a.stroke ?? ink, strokeWidth: a.strokeWidth, dash: a.dash, opacity, round: true,
      shadow: a.shadow, glow: a.glow,
    };
    const pieces = curvePieces(fn, xs, ys, toX, toY);
    if (pieces.length === 0) throw new ToolError("La curva no pasa por esa zona: cambia «xRange» o «yRange».");
    for (const points of pieces) {
      out.push({
        ...shapeStyle(style), type: "bezier", closed: false,
        nodes: points.map((point) => ({ point, in: null, out: null })),
      });
    }
  }
  if (marked.length > 0) out.push(...dots(marked.map((p) => ({ x: toX(p.x), y: toY(p.y) })), a, "stroke"));
  return out;
}

// ---------- Título y tarjeta ----------

/** latex solo si lleva $: un título normal no es una fórmula */
const titleLook = (a: Args, title: string) => ({
  text: title, bold: a.bold !== false, latex: a.latex === true && title.includes("$"), align: a.align,
});

/** Un círculo con una flecha dentro, y el título al lado */
async function heading(a: Args, mode: Mode): Promise<SceneElement[]> {
  const x = num(a, "x"), y = num(a, "y");
  const size = optionalNum(a, "size", 1, 2000) ?? 40;
  const radius = size * 0.6; // lo que mide una línea
  const cx = x + radius, cy = y + radius;
  const stroke = a.stroke ?? a.color;
  const strokeWidth = optionalNum(a, "strokeWidth", 0, 1000) ?? Math.max(1, size / 14);
  const { el } = await words(a, { ...titleLook(a, text(a, "text")), size, maxWidth: a.maxWidth }, mode);
  return [
    ...toElements({ type: "ellipse", cx, cy, rx: radius, ry: radius, fill: a.fill, stroke, strokeWidth, opacity: a.opacity }, mode),
    ...toElements({
      type: "line", x1: cx - radius * 0.55, y1: cy, x2: cx + radius * 0.6, y2: cy,
      stroke, strokeWidth, arrow: "end", opacity: a.opacity,
    }, mode),
    translate(el, x + radius * 2 + size * 0.35, y),
  ];
}

/** Una caja con título y texto dentro. Mide lo que lleve, salvo que se diga */
async function card(a: Args, mode: Mode): Promise<SceneElement[]> {
  const x = num(a, "x"), y = num(a, "y");
  const size = optionalNum(a, "size", 1, 2000) ?? 32;
  const pad = size * 0.7;
  const askedWidth = optionalNum(a, "width", 1), askedHeight = optionalNum(a, "height", 1);
  if (askedWidth !== undefined && askedWidth <= pad * 2 + size) {
    throw new ToolError(`«width» es poco para una tarjeta con letra de ${size}: usa más de ${Math.ceil(pad * 2 + size)}.`);
  }
  const maxWidth = askedWidth === undefined ? undefined : askedWidth - pad * 2;
  const align = oneOf(a, "align", ALIGNS, "center");
  if (a.title == null && a.text == null) throw new ToolError("A «card» le falta «title» o «text».");
  const common = { size, maxWidth, align };
  const title = a.title == null
    ? null
    : await words(a, { ...titleLook(a, text(a, "title")), ...common, color: a.titleColor ?? a.color }, mode);
  const body = a.text == null
    ? null
    : await words(a, { text: text(a, "text"), latex: a.latex, bold: a.bold, ...common }, mode);

  const gap = title && body ? size * 0.4 : 0;
  // Una fórmula no siempre cabe en el ancho pedido: la caja crece con ella
  const inner = Math.max(maxWidth ?? 0, title?.width ?? 0, body?.width ?? 0);
  const width = inner + pad * 2;
  const needed = (title?.height ?? 0) + gap + (body?.height ?? 0) + pad * 2;
  const height = Math.max(askedHeight ?? 0, needed);
  const at = (own: number) => x + pad + (inner - own) * ALIGNS_AT[align];
  // Si sobra alto, el título se queda arriba y lo demás en medio de lo que queda
  const spare = (height - needed) / 2;
  const bodyY = y + pad + (title?.height ?? 0) + gap + spare;
  return [
    ...toElements({
      type: "rect", x, y, width, height, radius: a.radius ?? size * 0.5,
      fill: a.fill, stroke: a.stroke === undefined ? a.color : a.stroke, strokeWidth: a.strokeWidth, dash: a.dash,
      gradient: a.gradient, shadow: a.shadow, glow: a.glow, opacity: a.opacity,
    }, mode),
    ...(title ? [translate(title.el, at(title.width), y + pad + (body ? 0 : spare))] : []),
    ...(body ? [translate(body.el, at(body.width), bodyY)] : []),
  ];
}
const ALIGNS_AT = { left: 0, center: 0.5, right: 1 };

// ---------- Piezas guardadas ----------

async function piece(a: Args, mode: Mode): Promise<SceneElement[]> {
  const { clip, name } = findPiece(text(a, "name"), mode);
  if (clip.kind !== "scene") throw new ToolError(`«${name}» es de Pixel Art.`);
  let elements = copyElements(clip.elements, 0, 0);
  if (a.texts != null) {
    const texts = list(a, "texts", 500);
    const places = elements.filter((el) => el.type === "text").length;
    if (texts.length > places) throw new ToolError(`«${name}» tiene ${places} textos, y «texts» trae ${texts.length}.`);
    let i = 0;
    elements = elements.map((el) => {
      if (el.type !== "text" || i >= texts.length) return el;
      const next = texts[i++];
      if (next === null) return el; // este se queda como está
      return { ...el, text: text({ texts: next }, "texts"), spans: undefined };
    });
  }
  if (elements.some((el) => el.type === "text" && el.latex)) await loadFormulas();
  await loadTextFonts(elements);
  const box = unionRects(elements.map(elementBounds))!;
  const width = optionalNum(a, "width", 0.01), height = optionalNum(a, "height", 0.01);
  // No se deforma: con los dos lados, cabe en ese hueco
  const scale = Math.min(
    width && box.width ? width / box.width : Infinity,
    height && box.height ? height / box.height : Infinity,
  );
  const x = num(a, "x"), y = num(a, "y");
  if (Number.isFinite(scale)) elements = elements.map((el) => scaleElement(el, box, scale, scale));
  const now = unionRects(elements.map(elementBounds))!;
  return elements.map((el) => translate(el, x - now.x, y - now.y));
}
