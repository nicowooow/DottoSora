// El aspecto de un elemento ya dibujado, con los mismos ajustes que las
// herramientas: así el panel usa los mismos controles para los dos.
import type { ToolSettings } from "../settings";
import { DEFAULTS } from "../settings";
import type { ToolStyle } from "../tool";
import type { SceneElement } from "./elements";
import { shapeStyle } from "./shape-style";

type Key = keyof ToolSettings;

/** Ajustes que tiene cada tipo de elemento, en el orden del panel */
export function styleKeys(el: SceneElement): Key[] {
  switch (el.type) {
    case "stroke":
      return ["size", "grain", "thinning", "taper", "smoothing", "streamline"];
    case "rect":
      return ["shapeMode", "fillColor", "size", "dash", "radius"];
    case "ellipse":
      return ["shapeMode", "fillColor", "size", "dash"];
    case "bezier":
      return ["shapeMode", "fillColor", "size", "dash", "round"];
    case "line":
      return ["size", "dash", "round"];
    case "text":
      return ["font", "fontSize"];
    case "area":
      return [];
  }
}

export function styleOf(el: SceneElement): ToolStyle {
  const base = { ...DEFAULTS, opacity: el.opacity ?? 1 };
  switch (el.type) {
    case "stroke":
      return { ...base, ...el.feel, color: el.color, size: el.size, grain: el.grain ?? 0 };
    case "text":
      return { ...base, color: el.color, fontSize: el.size, font: el.font ?? DEFAULTS.font };
    case "area":
      return { ...base, color: el.color };
    default:
      return {
        ...base,
        color: el.stroke ?? el.fill ?? "#000000",
        fillColor: el.fill ?? DEFAULTS.fillColor,
        shapeMode: !el.fill ? "outline" : el.stroke ? "both" : "fill",
        size: el.strokeWidth,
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
    case "stroke": {
      const { color, size, opacity, grain, thinning, taper, smoothing, streamline } = style;
      return { ...el, color, size, opacity, grain, feel: { thinning, taper, smoothing, streamline } };
    }
    case "text":
      return { ...el, color: style.color, opacity: style.opacity, size: style.fontSize, font: style.font };
    case "area":
      return { ...el, color: style.color, opacity: style.opacity };
    default: {
      // shapeStyle solo pone dash y round si hacen falta: primero se quitan
      const next = { ...el, dash: undefined, round: undefined, ...shapeStyle(style) };
      return next.type === "rect" ? { ...next, radius: style.radius } : next;
    }
  }
}
