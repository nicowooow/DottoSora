// Ajustes de la herramienta → aspecto de un texto, y sombra y brillo de cualquiera.
import type { ToolStyle } from "../tool";

export const effectStyle = (style: ToolStyle) => ({
  ...(style.shadow && {
    shadow: { color: style.shadowColor, blur: style.shadowBlur, dx: style.shadowX, dy: style.shadowY },
  }),
  ...(style.glow && { glow: { color: style.glowColor, blur: style.glowBlur, dx: 0, dy: 0 } }),
});

export const textStyle = (style: ToolStyle) => ({
  size: style.fontSize,
  font: style.font,
  bold: style.bold,
  italic: style.italic,
  latex: style.latex || undefined,
  maxWidth: style.maxWidth || undefined,
  align: style.textAlign === "left" ? undefined : style.textAlign,
  lineHeight: style.lineHeight,
  color: style.color,
  opacity: style.opacity,
  ...effectStyle(style),
});
