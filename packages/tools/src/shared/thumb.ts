import type { Rect } from "@dottosora/core";

/** Limpia la miniatura y la deja lista para pintar esa zona, centrada. null = nada que pintar */
export function fitThumb(canvas: HTMLCanvasElement, area: Rect | null) {
  const ctx = canvas.getContext("2d")!;
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!area || area.width === 0 || area.height === 0) return null;
  const scale = Math.min(canvas.width / area.width, canvas.height / area.height);
  ctx.translate((canvas.width - area.width * scale) / 2, (canvas.height - area.height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.translate(-area.x, -area.y);
  return ctx;
}
