// La escena como archivo .svg. Todo sale como formas, no como píxeles.
// La textura del lápiz y de la tiza no existe en SVG: salen lisos.
import { stampedImage, strokeLayers } from "@dottosora/canvas";
import type { Color, Rect } from "@dottosora/core";
import { arrowsToSvgPath, dashOf, gradientLine, shapeToSvgPath } from "@dottosora/vector";
import type { SceneLayer, SceneLayers } from "./layer-actions";
import {
  centerOf, isRotated, paintedBounds,
  type ImageElement, type SceneElement, type ShapeElement, type TextElement,
} from "./elements";
import { effectPasses, effectsOf } from "./effects";
import { wholeBox } from "./image-crop";
import { layoutText, type TextLook } from "./text-layout";

/** Los valores van entre comillas: "<" o una comilla en un texto romperían el archivo */
const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

type Attributes = Record<string, string | number | null | undefined | false>;

const tag = (name: string, attributes: Attributes, children = "") => {
  const list = Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([key, value]) => ` ${key}="${escape(String(value))}"`)
    .join("");
  return children ? `<${name}${list}>${children}</${name}>` : `<${name}${list}/>`;
};

/**
 * background = null: fondo transparente. inside = la parte del dibujo que se ve;
 * de ahí a area queda el margen
 */
export function sceneToSvg(
  doc: SceneLayers,
  area: Rect,
  background: Color | null,
  inside: Rect = area,
): string {
  const { x, y, width, height } = area;
  let body = doc.layers.flatMap((layer, i) => layerToSvg(layer, baseOf(doc.layers, i)));
  if (inside !== area) {
    // Un <svg> dentro de otro recorta lo que se sale
    const viewBox = `${inside.x} ${inside.y} ${inside.width} ${inside.height}`;
    body = [tag("svg", { ...inside, viewBox }, `\n${body.join("\n")}\n`)];
  }
  if (background) body.unshift(tag("rect", { x, y, width, height, fill: background }));
  return tag(
    "svg",
    { xmlns: "http://www.w3.org/2000/svg", width, height, viewBox: `${x} ${y} ${width} ${height}` },
    `\n${body.join("\n")}\n`,
  );
}

/** La capa a la que está recortada; null = a ninguna */
const baseOf = (layers: SceneLayer[], index: number) =>
  layers[index].clip ? (layers.slice(0, index).findLast((l) => !l.clip) ?? null) : null;

function layerToSvg(layer: SceneLayer, base: SceneLayer | null): string[] {
  if (!layer.visible || (base && !base.visible)) return [];
  const content = (l: SceneLayer) => l.content.filter((el) => !el.hidden).map(elementToSvg).join("\n");
  const maskId = `recorte-${layer.id}`;
  const mask = base ? tag("mask", { id: maskId, style: "mask-type:alpha" }, content(base)) : "";
  const group = tag(
    "g",
    {
      opacity: layer.opacity < 1 && layer.opacity,
      style: layer.blend !== "source-over" && `mix-blend-mode:${layer.blend === "lighter" ? "plus-lighter" : layer.blend}`,
      mask: base && `url(#${maskId})`,
    },
    content(layer),
  );
  return [mask + group];
}

function elementToSvg(el: SceneElement): string {
  const passes = effectPasses(effectsOf(el));
  if (passes.length === 0) return plainToSvg(el);
  const id = `efecto-${el.id}`;
  const { x, y, width, height } = paintedBounds(el);
  const effects = passes.map(({ color, blur, dx, dy }, i) =>
    tag("feGaussianBlur", { in: "SourceAlpha", stdDeviation: blur / 2 }) +
    tag("feOffset", { dx, dy, result: `b${i}` }) +
    tag("feFlood", { "flood-color": color }) +
    tag("feComposite", { in2: `b${i}`, operator: "in", result: `e${i}` }),
  );
  const merge = [...passes.map((_, i) => `e${i}`), "SourceGraphic"].map((name) => tag("feMergeNode", { in: name }));
  const filter = tag(
    "filter",
    { id, filterUnits: "userSpaceOnUse", x, y, width, height, "color-interpolation-filters": "sRGB" },
    effects.join("") + tag("feMerge", {}, merge.join("")),
  );
  // Por fuera del giro: la sombra cae siempre hacia el mismo lado
  return filter + tag("g", { filter: `url(#${id})` }, plainToSvg(el));
}

function plainToSvg(el: SceneElement): string {
  const opacity = el.opacity === 1 ? undefined : el.opacity;
  switch (el.type) {
    case "stroke": {
      const stamped = el.brush === "stamp" && stampedImage(el);
      if (stamped) {
        const { src, ...area } = stamped;
        return tag("image", { ...area, href: src, opacity });
      }
      // La transparencia va en cada capa, igual que al pintar en el canvas
      const layers = strokeLayers(el).map(({ d, alpha, lineWidth }) =>
        lineWidth === undefined
          ? tag("path", { d, fill: el.color, "fill-opacity": alpha * (opacity ?? 1) })
          : tag("path", {
              d, fill: "none", stroke: el.color, "stroke-width": lineWidth,
              "stroke-opacity": alpha * (opacity ?? 1), "stroke-linecap": "round", "stroke-linejoin": "round",
            }),
      );
      return layers.length === 1 ? layers[0] : tag("g", {}, layers.join(""));
    }
    case "area": {
      const d = el.rings.map((ring) => `M ${ring.map((p) => `${p.x} ${p.y}`).join(" L ")} Z`).join(" ");
      return tag("path", { d, fill: el.color, "fill-rule": "evenodd", opacity });
    }
    case "text":
      return textToSvg(el, opacity);
    case "image":
      return imageToSvg(el, opacity);
    default:
      return shapeToSvg(el, opacity);
  }
}

const turn = (el: SceneElement) => {
  if (!isRotated(el) || !el.rotation) return undefined;
  const { x, y } = centerOf(el);
  return `rotate(${el.rotation} ${x} ${y})`;
};

function imageToSvg(el: ImageElement, opacity: number | undefined) {
  const { flipX, flipY, radius = 0 } = el;
  const { x, y } = centerOf(el);
  const flip = (flipX || flipY) &&
    ` translate(${x} ${y}) scale(${flipX ? -1 : 1} ${flipY ? -1 : 1}) translate(${-x} ${-y})`;
  const transform = `${turn(el) ?? ""}${flip || ""}` || undefined;
  // El volteo ya va en transform
  const image = { ...wholeBox({ ...el, flipX: false, flipY: false }), href: el.src, preserveAspectRatio: "none" };
  if (!radius && !el.crop) return tag("image", { ...image, opacity, transform });
  const id = `recorte-${el.id}`;
  const { width, height } = el;
  const rx = Math.min(radius, width / 2, height / 2);
  const clip = tag("clipPath", { id }, tag("rect", { x: el.x, y: el.y, width, height, rx }));
  return clip + tag("g", { opacity, transform }, tag("g", { "clip-path": `url(#${id})` }, tag("image", image)));
}

const fontOf = (look: TextLook) => ({
  "font-family": `'${look.font ?? "VictorMono"}', monospace`,
  "font-size": look.size,
  "font-weight": look.bold && "bold",
  "font-style": look.italic && "italic",
});

function textToSvg(el: TextElement, opacity: number | undefined) {
  const { parts } = layoutText(el);
  const at = (part: (typeof parts)[number]) => ({ x: el.x + part.x, y: el.y + part.baseline });
  const common = { transform: turn(el), opacity };
  if (parts.every((part) => "text" in part)) {
    const pieces = parts.map((part) =>
      tag("tspan", { ...at(part), fill: part.look.color, ...fontOf(part.look) }, escape("text" in part ? part.text : "")),
    );
    return tag("text", { "xml:space": "preserve", ...common }, pieces.join(""));
  }
  const pieces = parts.map((part) => {
    const { x, y } = at(part);
    return "text" in part
      ? tag("text", { x, y, ...fontOf(part.look), "xml:space": "preserve" }, escape(part.text))
      : tag("g", { transform: `translate(${x} ${y}) scale(${part.look.size / 1000})` }, part.formula.markup);
  });
  // color: MathJax pinta con "currentColor"
  return tag("g", { fill: el.color, color: el.color, ...common }, pieces.join(""));
}

function shapeToSvg(el: ShapeElement, opacity: number | undefined) {
  const line = el.fill ? gradientLine(el) : null;
  const gradientId = `degradado-${el.id}`;
  let gradient = "";
  if (line && el.fill && el.gradient) {
    const { from, to } = line;
    const stops =
      tag("stop", { offset: 0, "stop-color": el.fill }) +
      tag("stop", { offset: 1, "stop-color": el.gradient.color });
    const common = { id: gradientId, gradientUnits: "userSpaceOnUse" };
    gradient =
      el.gradient.type === "radial"
        ? tag("radialGradient", { ...common, cx: from.x, cy: from.y, r: to.x - from.x }, stops)
        : tag("linearGradient", { ...common, x1: from.x, y1: from.y, x2: to.x, y2: to.y }, stops);
  }
  const bordered = el.stroke !== null && el.strokeWidth > 0;
  const arrows = bordered && arrowsToSvgPath(el);
  const shape =
    gradient +
    tag("path", {
      d: shapeToSvgPath(el),
      fill: gradient ? `url(#${gradientId})` : (el.fill ?? "none"),
      // Por separado y no opacity: igual que en el canvas, el relleno se ve bajo el borde
      "fill-opacity": opacity,
      ...(bordered && {
        stroke: el.stroke,
        "stroke-opacity": opacity,
        "stroke-width": el.strokeWidth,
        "stroke-dasharray": dashOf(el)?.join(" "),
        "stroke-linecap": (el.round || el.dash === "dotted") && "round",
        "stroke-linejoin": el.round && "round",
      }),
    }) +
    (arrows ? tag("path", { d: arrows, fill: el.stroke, "fill-opacity": opacity }) : "");
  return tag("g", { transform: turn(el) }, shape);
}
