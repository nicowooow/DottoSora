// El aspecto de un elemento ya dibujado, con los mismos ajustes que las
// herramientas: así el panel usa los mismos controles para los dos.
import type { ToolSettings } from "../settings";
import { DEFAULTS, EFFECTS } from "../settings";
import type { ToolStyle } from "../tool";
import { effectsOf } from "./effects";
import type { SceneElement } from "./elements";
import { shapeStyle } from "./shape-style";
import { strokeStyle } from "./stroke-style";
import { scaleSpans } from "./text-spans";
import { effectStyle, textStyle } from "./text-style";
import { cornerOf, keepCorner } from "./transform";

type Key = keyof ToolSettings;

const FILL: Key[] = ["shapeMode", "fillColor", "gradient", "gradientColor", "gradientAngle"];

/** Ajustes que tiene cada tipo de elemento, en el orden del panel */
export function styleKeys(el: SceneElement): Key[] {
  switch (el.type) {
    case "stroke":
      return ["brushType", "stamp", "spacing", "follow", "size", "grain", "thinning", "taper", "smoothing", "streamline"];
    case "rect":
      return [...FILL, "size", "dash", "radius", ...EFFECTS];
    case "ellipse":
      return [...FILL, "size", "dash", ...EFFECTS];
    case "bezier":
      return [...FILL, "size", "dash", "round", ...EFFECTS];
    case "line":
      return ["arrow", "size", "dash", "round", ...EFFECTS];
    case "text":
      return ["latex", "font", "fontSize", "bold", "italic", "textAlign", "maxWidth", "lineHeight", ...EFFECTS];
    case "image":
      return ["radius", ...EFFECTS];
    case "area":
      return [];
  }
}

export function styleOf(el: SceneElement): ToolStyle {
  const { shadow, glow } = effectsOf(el);
  const base = {
    ...DEFAULTS,
    opacity: el.opacity ?? 1,
    ...(shadow && {
      shadow: true, shadowColor: shadow.color, shadowBlur: shadow.blur, shadowX: shadow.dx, shadowY: shadow.dy,
    }),
    ...(glow && { glow: true, glowColor: glow.color, glowBlur: glow.blur }),
  };
  switch (el.type) {
    case "stroke":
      return {
        ...base,
        ...el.feel,
        color: el.color,
        size: el.size,
        grain: el.grain ?? 0,
        brushType: el.brush ?? "ink",
        ...(el.stamp && { stamp: el.stamp.id, spacing: el.stamp.spacing, follow: el.stamp.follow }),
      };
    case "text":
      return {
        ...base,
        color: el.color,
        fontSize: el.size,
        font: el.font ?? DEFAULTS.font,
        bold: el.bold ?? false,
        italic: el.italic ?? false,
        latex: el.latex ?? false,
        textAlign: el.align ?? "left",
        maxWidth: el.maxWidth ?? 0,
        lineHeight: el.lineHeight ?? DEFAULTS.lineHeight,
      };
    case "area":
      return { ...base, color: el.color };
    case "image":
      return { ...base, color: "#000000", radius: el.radius ?? 0 }; // no tiene color
    default:
      return {
        ...base,
        color: el.stroke ?? el.fill ?? "#000000",
        fillColor: el.fill ?? DEFAULTS.fillColor,
        shapeMode: !el.fill ? "outline" : el.stroke ? "both" : "fill",
        size: el.strokeWidth,
        ...(el.gradient && {
          gradient: el.gradient.type,
          gradientColor: el.gradient.color,
          gradientAngle: el.gradient.angle,
        }),
        arrow: (el.type === "line" && el.arrow) || "none",
        dash: el.dash ?? "solid",
        round: el.round ?? false,
        radius: el.type === "rect" ? (el.radius ?? 0) : 0,
      };
  }
}

/** El elemento con parte de su aspecto cambiado */
export function withStyle(el: SceneElement, change: Partial<ToolStyle>): SceneElement {
  const style = { ...styleOf(el), ...change };
  const none = { shadow: undefined, glow: undefined }; // effectStyle solo los pone si hacen falta
  switch (el.type) {
    case "stroke":
      return { ...el, ...strokeStyle(style) };
    case "text": {
      const next = { ...el, ...none, ...textStyle(style), spans: scaleSpans(el.spans, style.fontSize / el.size) };
      return keepCorner(next, cornerOf(el));
    }
    case "area":
      return { ...el, color: style.color, opacity: style.opacity };
    case "image":
      return { ...el, ...none, ...effectStyle(style), opacity: style.opacity, radius: style.radius || undefined };
    default: {
      // shapeStyle solo pone estos si hacen falta: primero se quitan
      const next = { ...el, ...none, dash: undefined, round: undefined, gradient: undefined, ...shapeStyle(style) };
      if (next.type === "rect") return { ...next, radius: style.radius };
      if (next.type === "line") return { ...next, arrow: style.arrow === "none" ? undefined : style.arrow };
      return next;
    }
  }
}
