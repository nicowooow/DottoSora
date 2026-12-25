// El aspecto de un elemento ya dibujado, con los mismos ajustes que las
// herramientas: así el panel usa los mismos controles para los dos.
import type { ToolSettings } from "../settings";
import { DEFAULTS } from "../settings";
import type { ToolStyle } from "../tool";
import type { SceneElement } from "./elements";
import { shapeStyle } from "./shape-style";
import { strokeStyle } from "./stroke-style";

type Key = keyof ToolSettings;

const FILL: Key[] = ["shapeMode", "fillColor", "gradient", "gradientColor", "gradientAngle"];

/** Ajustes que tiene cada tipo de elemento, en el orden del panel */
export function styleKeys(el: SceneElement): Key[] {
  switch (el.type) {
    case "stroke":
      return ["brushType", "stamp", "spacing", "follow", "size", "grain", "thinning", "taper", "smoothing", "streamline"];
    case "rect":
      return [...FILL, "size", "dash", "radius"];
    case "ellipse":
      return [...FILL, "size", "dash"];
    case "bezier":
      return [...FILL, "size", "dash", "round"];
    case "line":
      return ["arrow", "size", "dash", "round"];
    case "text":
      return ["font", "fontSize", "bold", "italic"];
    case "area":
    case "image":
      return [];
  }
}

export function styleOf(el: SceneElement): ToolStyle {
  const base = { ...DEFAULTS, opacity: el.opacity ?? 1 };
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
      };
    case "area":
      return { ...base, color: el.color };
    case "image":
      return { ...base, color: "#000000" }; // no tiene color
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
  switch (el.type) {
    case "stroke":
      return { ...el, ...strokeStyle(style) };
    case "text":
      return {
        ...el,
        color: style.color,
        opacity: style.opacity,
        size: style.fontSize,
        font: style.font,
        bold: style.bold,
        italic: style.italic,
      };
    case "area":
      return { ...el, color: style.color, opacity: style.opacity };
    case "image":
      return { ...el, opacity: style.opacity };
    default: {
      // shapeStyle solo pone estos si hacen falta: primero se quitan
      const next = { ...el, dash: undefined, round: undefined, gradient: undefined, ...shapeStyle(style) };
      if (next.type === "rect") return { ...next, radius: style.radius };
      if (next.type === "line") return { ...next, arrow: style.arrow === "none" ? undefined : style.arrow };
      return next;
    }
  }
}
