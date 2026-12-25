// Ajustes de la herramienta → aspecto de un trazo a mano.
import type { ToolStyle } from "../tool";

export function strokeStyle({
  color, size, opacity, grain, brushType, thinning, taper, smoothing, streamline,
  stamp, spacing, follow,
}: ToolStyle) {
  return {
    color,
    size,
    opacity,
    grain,
    brush: brushType === "ink" ? undefined : brushType,
    stamp: brushType === "stamp" && stamp ? { id: stamp, spacing, follow } : undefined,
    feel: { thinning, taper, smoothing, streamline },
  };
}
