// Lo que pide edit_elements → qué se le hace a cada elemento. Si algo no vale para
// su tipo, falla: decir que se cambió algo que sigue igual confunde a la IA.
import { boundsOf, type Rect } from "@dottosora/core";
import {
  cornerOf, keepCorner, moveSpans, outline, scaleElement, scaleSpans, translate,
  type SceneElement, type TextElement,
} from "@dottosora/tools";
import type { Mode } from "@/project/types";
import { ToolError } from "./app";
import { ALIGNS, fontName, readEffect, readGradient, readSpans } from "./to-element";
import { color, num, oneOf, text, type Args } from "./values";

type Type = SceneElement["type"];
/** Como los llama la IA */
export const typeName = (type: Type) => (type === "bezier" ? "path" : type);

const FILLED: Type[] = ["rect", "ellipse", "bezier"];
const SHAPES: Type[] = [...FILLED, "line"];
const EFFECTS: Type[] = [...SHAPES, "text", "image"];
const SIZED: Type[] = [...SHAPES, "image", "stroke", "area"];
const ALL: Type[] = [...SIZED, "text"];

/** Para qué tipos vale cada propiedad */
const VALID: Record<string, Type[]> = {
  x: ALL, y: ALL, dx: ALL, dy: ALL, opacity: ALL,
  width: SIZED, height: SIZED,
  color: ["stroke", "area", "text"],
  fill: FILLED, gradient: FILLED,
  stroke: SHAPES, strokeWidth: SHAPES,
  size: ["text", "stroke"],
  text: ["text"], spans: ["text"], font: ["text"], bold: ["text"], italic: ["text"],
  align: ["text"], maxWidth: ["text"], lineHeight: ["text"],
  radius: ["rect", "image"],
  rotation: ["rect", "ellipse", "text", "image"],
  shadow: EFFECTS, glow: EFFECTS,
};
export const EDITABLE = Object.keys(VALID);

/** El hueco del elemento sin contar borde ni giro: en rect, text e image, su x, y */
function frameOf(el: SceneElement): Rect {
  const points = outline("rotation" in el ? { ...el, rotation: 0 } : el);
  return boundsOf(points) ?? { x: 0, y: 0, width: 0, height: 0 };
}

function resized(el: SceneElement, width: number | undefined, height: number | undefined): SceneElement {
  if (width === undefined && height === undefined) return el;
  const old = frameOf(el);
  if ((width !== undefined && old.width === 0) || (height !== undefined && old.height === 0)) {
    throw new ToolError(`El elemento ${el.id} mide 0 en ese lado: no se puede estirar. No se ha cambiado nada.`);
  }
  let sx = width === undefined ? 1 : width / old.width;
  let sy = height === undefined ? 1 : height / old.height;
  // Una imagen no se deforma si solo se dice un lado
  if (el.type === "image") {
    if (width === undefined) sx = sy;
    if (height === undefined) sy = sx;
  }
  const next = { width: old.width * sx, height: old.height * sy };
  if (el.type === "rect" || el.type === "image") return { ...el, ...next };
  if (el.type === "ellipse") {
    return { ...el, rx: next.width / 2, ry: next.height / 2, cx: old.x + next.width / 2, cy: old.y + next.height / 2 };
  }
  return scaleElement(el, old, sx, sy);
}

/** Lee lo que se pide una vez, y da cómo cambiar cada elemento */
export function readEdit(args: Args, mode: Mode): (el: SceneElement) => SceneElement {
  const has = (name: string) => args[name] !== undefined;
  const asked = EDITABLE.filter(has);
  /** null = quitarlo */
  const optional = <T>(name: string, read: (value: unknown) => T) =>
    has(name) ? { [name]: args[name] === null ? undefined : read(args[name]) } : {};
  const number = (name: string, min: number, max: number) => (has(name) ? num(args, name, min, max) : undefined);
  const yes = (name: string) => {
    if (!has(name)) return {};
    if (typeof args[name] !== "boolean") throw new ToolError(`«${name}» tiene que ser true o false.`);
    return { [name]: args[name] };
  };
  const paint = (name: "fill" | "stroke") =>
    has(name) ? { [name]: args[name] === null ? null : color(args[name], name) } : {};

  if (has("text") && has("spans")) {
    throw new ToolError("Usa «text» o «spans», no los dos: «spans» ya lleva el texto.");
  }
  const words = has("text") ? text(args, "text") : null;
  const parts = has("spans") ? readSpans(args) : null;
  const size = number("size", 0.1, 2000);
  const width = number("width", 0.01, 1e6), height = number("height", 0.01, 1e6);
  const x = number("x", -1e6, 1e6), y = number("y", -1e6, 1e6);
  const dx = number("dx", -1e6, 1e6) ?? 0, dy = number("dy", -1e6, 1e6) ?? 0;
  const rotation = number("rotation", -1e6, 1e6);
  const gradient = optional("gradient", readGradient);
  const look = {
    ...(has("color") && { color: color(args.color, "color") }),
    // Un color liso sustituye al degradado
    ...(has("fill") && { ...paint("fill"), gradient: undefined }),
    ...gradient,
    ...paint("stroke"),
    ...(has("strokeWidth") && { strokeWidth: number("strokeWidth", 0, 1000) }),
    ...(has("opacity") && { opacity: number("opacity", 0, 1) }),
    ...(has("radius") && { radius: number("radius", 0, 1e6) }),
    ...(has("font") && { font: fontName(args.font, mode) }),
    ...yes("bold"),
    ...yes("italic"),
    ...(has("align") && { align: oneOf(args, "align", ALIGNS) }),
    ...optional("maxWidth", () => num(args, "maxWidth", 1, 1e6)),
    ...(has("lineHeight") && { lineHeight: number("lineHeight", 0.5, 10) }),
    ...optional("shadow", (value) => readEffect(value, "shadow")),
    ...optional("glow", (value) => readEffect(value, "glow")),
  };

  const changeText = (el: TextElement): TextElement => {
    if (parts && el.latex) {
      throw new ToolError(`El elemento ${el.id} es una fórmula: no lleva «spans». No se ha cambiado nada.`);
    }
    const next: TextElement = {
      ...el,
      ...look,
      ...(words !== null && { text: words, spans: moveSpans(el.spans, el.text, words) }),
      ...parts,
      ...(size !== undefined && { size }),
    };
    if (size !== undefined && !parts) next.spans = scaleSpans(next.spans, size / el.size);
    return keepCorner(next, cornerOf(el)); // al crecer no se mueve de sitio
  };

  return (el) => {
    const wrong = asked.filter((name) => !VALID[name].includes(el.type));
    if (wrong.length > 0) {
      const names = wrong.map((name) => `«${name}»`).join(", ");
      const hint = el.type === "text" && (has("width") || has("height"))
        ? " El tamaño de un texto se cambia con «size», y su ancho con «maxWidth»."
        : "";
      throw new ToolError(`${names} no vale para un ${typeName(el.type)} (${el.id}). No se ha cambiado nada.${hint}`);
    }
    let next = el.type === "text"
      ? changeText(el)
      : ({ ...el, ...look, ...(el.type === "stroke" && size !== undefined && { size }) } as SceneElement);
    if (gradient.gradient && "fill" in next && !next.fill) {
      throw new ToolError(`El elemento ${el.id} no tiene relleno: el degradado va de «fill» a su color. No se ha cambiado nada.`);
    }
    next = resized(next, width, height);
    if (rotation !== undefined) next = { ...next, rotation: ((rotation % 360) + 360) % 360 } as SceneElement;
    const at = frameOf(next);
    return translate(next, (x === undefined ? 0 : x - at.x) + dx, (y === undefined ? 0 : y - at.y) + dy);
  };
}
