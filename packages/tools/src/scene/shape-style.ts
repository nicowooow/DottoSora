// Ajustes de la herramienta → estilo de una forma (rectángulo, elipse, línea, pluma).
import type { ToolStyle } from "../tool";

export function shapeStyle(style: ToolStyle) {
  const { shapeMode, color, fillColor, size, opacity, dash, round } = style;
  return {
    fill: shapeMode === "outline" ? null : shapeMode === "fill" ? color : fillColor,
    stroke: shapeMode === "fill" ? null : color,
    strokeWidth: size,
    opacity,
    ...(dash !== "solid" && { dash }),
    ...(round && { round }),
  };
}
