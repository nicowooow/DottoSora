// Pinta un proyecto entero en un canvas, sin editor: para exportar y para las miniaturas.
//   Hoja normal → la hoja (ej. 1920×1080, o 32×32 en Pixel Art)
//   Infinito    → lo dibujado, con un margen
import { growRect, unionRects, type Rect } from "@dottosora/core";
import { drawPixels, drawScene, elementBounds, pixelBounds } from "@dottosora/tools";
import { toPixelDoc, toSceneDoc } from "@/drawing/project-doc";
import { sheetSize } from "./sheet";
import type { Project } from "./types";

/** Qué zona del dibujo se pinta */
function paintedArea(project: Project): Rect {
  const size = sheetSize(project);
  if (size) return { x: 0, y: 0, ...size };
  if (project.mode === "pixel-art") {
    return pixelBounds(toPixelDoc(project)) ?? { x: 0, y: 0, width: 1, height: 1 };
  }
  const drawn = unionRects(toSceneDoc(project).elements.filter((el) => !el.hidden).map(elementBounds));
  return growRect(drawn ?? { x: 0, y: 0, width: 1, height: 1 }, 20);
}

/** El canvas toma el tamaño de la zona × la escala que se elija para ella */
export function paintProject(
  out: HTMLCanvasElement,
  project: Project,
  scaleFor: (area: Rect) => number,
) {
  const area = paintedArea(project);
  const scale = scaleFor(area);
  out.width = Math.max(1, Math.round(area.width * scale));
  out.height = Math.max(1, Math.round(area.height * scale));
  const ctx = out.getContext("2d")!;

  if (project.sheet.color !== "transparent") {
    ctx.fillStyle = project.sheet.color;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.scale(scale, scale);
  ctx.translate(-area.x, -area.y);
  if (project.mode === "pixel-art") drawPixels(ctx, toPixelDoc(project));
  else drawScene(ctx, toSceneDoc(project).elements);
}
