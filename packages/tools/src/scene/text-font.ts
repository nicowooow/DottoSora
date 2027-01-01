// Medir y elegir la letra de un texto. Aparte: lo usan elements.ts y text-layout.ts.
import type { TextElement } from "./elements";

export const TEXT_LINE_HEIGHT = 1.2;
export const textFont = (el: Pick<TextElement, "size" | "font" | "bold" | "italic">) =>
  `${el.italic ? "italic " : ""}${el.bold ? "bold " : ""}${el.size}px "${el.font ?? "VictorMono"}", monospace`;

let measurer: CanvasRenderingContext2D | null = null;
export function measureText(text: string, font: string, baseline: CanvasTextBaseline = "alphabetic") {
  measurer ??= document.createElement("canvas").getContext("2d")!;
  measurer.font = font;
  measurer.textBaseline = baseline;
  return measurer.measureText(text);
}

/** De la parte de arriba de la letra a la línea en que se apoya */
export const topToBaseline = (font: string) =>
  measureText("x", font).fontBoundingBoxAscent - measureText("x", font, "top").fontBoundingBoxAscent;
