// Lo que pide la IA ({ type: "rect", x, y... }) → elementos del dibujo.
import type { Point } from "@dottosora/core";
import { strokeStyle, type SceneElement } from "@dottosora/tools";
import type { Mode } from "@/project/types";
import { toolSetups } from "@/settings/tool-settings";
import { ToolError } from "./app";
import { parsePath } from "./svg-path";
import { color, list, num, object, oneOf, optionalColor, optionalNum, text, type Args } from "./values";

export const ELEMENT_TYPES = ["stroke", "line", "rect", "ellipse", "path", "text"] as const;
export const STROKE_TOOLS = ["pencil", "pen", "brush", "highlighter"] as const;

const base = () => ({ id: crypto.randomUUID() });

function shapeStyle(a: Args) {
  const fill = optionalColor(a, "fill"), stroke = optionalColor(a, "stroke");
  if (!fill && !stroke) throw new ToolError(`A «${String(a.type)}» le falta «fill» o «stroke»: no se vería.`);
  const gradient = a.gradient == null ? null : object(a.gradient, "gradient");
  return {
    ...base(),
    fill,
    stroke,
    strokeWidth: optionalNum(a, "strokeWidth", 0, 1000) ?? 3,
    opacity: optionalNum(a, "opacity", 0, 1),
    dash: a.dash == null ? undefined : oneOf(a, "dash", ["dashed", "dotted"] as const),
    round: a.round === true || undefined,
    gradient: gradient
      ? {
          type: oneOf(gradient, "type", ["linear", "radial"], "linear"),
          color: color(gradient.color, "gradient.color"),
          angle: optionalNum(gradient, "angle") ?? 90,
        }
      : undefined,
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
        type: "text",
        x: num(a, "x"), y: num(a, "y"),
        text: text(a, "text"),
        size: optionalNum(a, "size", 1, 2000) ?? 32,
        color: color(a.color, "color"),
        bold: a.bold === true || undefined,
        italic: a.italic === true || undefined,
        opacity: optionalNum(a, "opacity", 0, 1),
        rotation,
      }];
  }
}
