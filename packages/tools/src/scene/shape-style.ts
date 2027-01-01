// Ajustes de la herramienta → estilo de una forma (rectángulo, elipse, línea, pluma).
import type { ToolStyle } from "../tool";
import { effectStyle } from "./text-style";

export function shapeStyle(style: ToolStyle) {
  const {
    shapeMode, color, fillColor, size, opacity, dash, round,
    gradient, gradientColor, gradientAngle,
  } = style;
  return {
    fill: shapeMode === "outline" ? null : shapeMode === "fill" ? color : fillColor,
    stroke: shapeMode === "fill" ? null : color,
    strokeWidth: size,
    opacity,
    ...(shapeMode !== "outline" &&
      gradient !== "none" && {
        gradient: { type: gradient, color: gradientColor, angle: gradientAngle },
      }),
    ...(dash !== "solid" && { dash }),
    ...(round && { round }),
    ...effectStyle(style),
  };
}
