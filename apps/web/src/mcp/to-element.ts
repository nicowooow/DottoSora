// Lo que pide la IA ({ type: "rect", x, y... }) → elementos del dibujo.
import type { Point } from "@dottosora/core";
import { strokeStyle, TEXT_FONTS, type Effect, type SceneElement, type TextSpan } from "@dottosora/tools";
import { ownFonts } from "@/materials/library";
import { isInstalled } from "@/materials/read-files";
import type { Mode } from "@/project/types";
import { toolSetups } from "@/settings/tool-settings";
import { ToolError } from "./app";
import { parsePath } from "./svg-path";
import { color, list, num, object, oneOf, optionalColor, optionalNum, text, type Args } from "./values";

export const ELEMENT_TYPES = ["stroke", "line", "rect", "ellipse", "path", "text"] as const;
export const STROKE_TOOLS = ["pencil", "pen", "brush", "highlighter"] as const;

const base = () => ({ id: crypto.randomUUID() });

export const ALIGNS = ["left", "center", "right"] as const;

export function readGradient(value: unknown) {
  const g = object(value, "gradient");
  return {
    type: oneOf(g, "type", ["linear", "radial"] as const, "linear"),
    color: color(g.color, "gradient.color"),
    angle: optionalNum(g, "angle") ?? 90,
  };
}

/** Lo que no se diga: la sombra cae abajo a la derecha y el brillo rodea */
export function readEffect(value: unknown, name: "shadow" | "glow"): Effect {
  const e = object(value, name);
  const [blur, by] = name === "shadow" ? [12, 6] : [24, 0];
  return {
    color: color(e.color, `${name}.color`),
    blur: optionalNum(e, "blur", 0, 500) ?? blur,
    dx: optionalNum(e, "dx", -2000, 2000) ?? by,
    dy: optionalNum(e, "dy", -2000, 2000) ?? by,
  };
}
const effects = (a: Args) => ({
  ...(a.shadow != null && { shadow: readEffect(a.shadow, "shadow") }),
  ...(a.glow != null && { glow: readEffect(a.glow, "glow") }),
});

/** Con el nombre exacto con que está guardada */
export function fontName(value: unknown, mode: Mode): string {
  const wanted = typeof value === "string" ? value.trim() : "";
  const same = (name: string) => name.toLowerCase() === wanted.toLowerCase();
  const own = ownFonts(mode).find((m) => same(m.family) || same(m.name));
  const found = own?.family ?? TEXT_FONTS.find(same);
  if (found) return found;
  if (wanted && !/["'\\<>;{}]/.test(wanted) && isInstalled(wanted)) return wanted;
  throw new ToolError(`No hay ninguna letra «${String(value)}». Mira list_fonts.`);
}

/** [{ text: "hola ", bold: true }, ...] → el texto seguido y sus partes */
export function readSpans(args: Args): { text: string; spans?: TextSpan[] } {
  let whole = "";
  const spans: TextSpan[] = [];
  for (const value of list(args, "spans", 500)) {
    const s = object(value, "spans");
    if (typeof s.text !== "string" || !s.text) throw new ToolError("A cada parte de «spans» le falta «text».");
    const from = whole.length;
    whole += s.text;
    const look = {
      ...(s.color != null && { color: color(s.color, "spans.color") }),
      ...(typeof s.bold === "boolean" && { bold: s.bold }),
      ...(s.size != null && { size: num(s, "size", 1, 2000) }),
    };
    if (Object.keys(look).length > 0) spans.push({ from, to: whole.length, ...look });
  }
  if (!whole.trim()) throw new ToolError("«spans» no tiene nada escrito.");
  return { text: whole, spans: spans.length > 0 ? spans : undefined };
}

function written(a: Args) {
  if (a.spans == null) return { text: text(a, "text") };
  if (a.text != null) throw new ToolError("Usa «text» o «spans», no los dos: «spans» ya lleva el texto.");
  if (a.latex === true) throw new ToolError("Una fórmula no lleva «spans»: usa \\textcolor o \\textbf dentro de ella.");
  return readSpans(a);
}

export function shapeStyle(a: Args) {
  const fill = optionalColor(a, "fill"), stroke = optionalColor(a, "stroke");
  if (!fill && !stroke) throw new ToolError(`A «${String(a.type)}» le falta «fill» o «stroke»: no se vería.`);
  return {
    ...base(),
    ...effects(a),
    fill,
    stroke,
    strokeWidth: optionalNum(a, "strokeWidth", 0, 1000) ?? 3,
    opacity: optionalNum(a, "opacity", 0, 1),
    dash: a.dash == null ? undefined : oneOf(a, "dash", ["dashed", "dotted"] as const),
    round: a.round === true || undefined,
    gradient: a.gradient == null ? undefined : readGradient(a.gradient),
  };
}

const size = (a: Args, name: string) => num(a, name, 0.01);

function points(a: Args): Point[] {
  return list(a, "points", 5000).map((p) => {
    if (!Array.isArray(p)) throw new ToolError("Cada punto de «points» es [x, y] o [x, y, presión].");
    const [x, y, pressure = 0.5] = p as unknown[];
    const values = { x, y, pressure };
    return { x: num(values, "x"), y: num(values, "y"), pressure: num(values, "pressure", 0, 1) };
  });
}

export function toElements(value: unknown, mode: Mode): SceneElement[] {
  const a = object(value, "elements");
  const rotation = optionalNum(a, "rotation");
  switch (oneOf(a, "type", ELEMENT_TYPES)) {
    case "stroke": {
      // El tacto de cada herramienta es el mismo que dibujando a mano
      const { initial } = toolSetups(mode)[oneOf(a, "tool", STROKE_TOOLS, "pen")];
      return [{
        ...base(),
        type: "stroke",
        points: points(a),
        ...strokeStyle({
          ...initial,
          color: color(a.color, "color"),
          size: optionalNum(a, "size", 0.1, 1000) ?? initial.size,
          opacity: optionalNum(a, "opacity", 0, 1) ?? initial.opacity,
        }),
      }];
    }
    case "line":
      return [{
        ...shapeStyle({ ...a, fill: null }),
        type: "line",
        from: { x: num(a, "x1"), y: num(a, "y1") },
        to: { x: num(a, "x2"), y: num(a, "y2") },
        arrow: a.arrow == null ? undefined : oneOf(a, "arrow", ["end", "both"] as const),
      }];
    case "rect":
      return [{
        ...shapeStyle(a),
        type: "rect",
        x: num(a, "x"), y: num(a, "y"), width: size(a, "width"), height: size(a, "height"),
        radius: optionalNum(a, "radius", 0),
        rotation,
      }];
    case "ellipse":
      return [{
        ...shapeStyle(a),
        type: "ellipse",
        cx: num(a, "cx"), cy: num(a, "cy"), rx: size(a, "rx"), ry: size(a, "ry"),
        rotation,
      }];
    case "path":
      return parsePath(text(a, "d")).map((curve) => ({ ...shapeStyle(a), type: "bezier", ...curve }));
    case "text":
      return [{
        ...base(),
        ...effects(a),
        type: "text",
        x: num(a, "x"), y: num(a, "y"),
        ...written(a),
        size: optionalNum(a, "size", 1, 2000) ?? 32,
        font: a.font == null ? undefined : fontName(a.font, mode),
        maxWidth: optionalNum(a, "maxWidth", 1),
        align: a.align == null ? undefined : oneOf(a, "align", ALIGNS),
        lineHeight: optionalNum(a, "lineHeight", 0.5, 10),
        color: color(a.color, "color"),
        bold: a.bold === true || undefined,
        italic: a.italic === true || undefined,
        latex: a.latex === true || undefined,
        opacity: optionalNum(a, "opacity", 0, 1),
        rotation,
      }];
  }
}
