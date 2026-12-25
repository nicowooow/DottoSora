// Ajustes de la herramienta → aspecto de un trazo a mano.
import type { ToolStyle } from "../tool";

export function strokeStyle({
  color, size, opacity, grain, brushType, thinning, taper, smoothing, streamline,
}: ToolStyle) {
  return {
    color,
    size,
    opacity,
    grain,
    brush: brushType === "ink" ? undefined : brushType,
    feel: { thinning, taper, smoothing, streamline },
  };
}
