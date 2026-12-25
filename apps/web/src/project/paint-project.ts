// Pinta un proyecto entero en un canvas, sin editor: para exportar y para las miniaturas.
//   Hoja normal → la hoja (ej. 1920×1080, o 32×32 en Pixel Art)
//   Infinito    → lo dibujado, con un margen
import { growRect, unionRects, type Rect } from "@dottosora/core";
import {
  drawLayers, drawPixels, drawScene, loadImage, pixelBounds, visibleBounds,
} from "@dottosora/tools";
import { toPixelDoc, toSceneDoc } from "@/drawing/project-doc";
import { sheetSize } from "./sheet";
import type { Project } from "./types";

/** Qué zona del dibujo se pinta. crop = solo lo dibujado, sin el resto de la hoja */
export function paintedArea(project: Project, crop = false): Rect {
  const size = sheetSize(project);
  if (size && !crop) return { x: 0, y: 0, ...size };
  const nothing = { x: 0, y: 0, width: 1, height: 1 };
  const union = (rects: (Rect | null)[]) => unionRects(rects.filter((r) => r !== null)) ?? nothing;
  if (project.mode === "pixel-art") {
    return union(toPixelDoc(project).layers.map((l) => l.visible ? pixelBounds(l.content) : null));
  }
  return growRect(
    union(toSceneDoc(project).layers.map((l) => l.visible ? visibleBounds(l.content) : null)),
    crop ? 0 : 20,
  );
}

/** Las fotos pegadas tardan un momento en poder pintarse: esperar antes de paintProject */
export async function loadProjectImages(project: Project) {
  if (project.mode === "pixel-art") return;
  await Promise.all(
    toSceneDoc(project).layers.flatMap((layer) =>
      layer.content.flatMap((el) => (el.type === "image" ? [loadImage(el.src)] : [])),
    ),
  );
}

/** El canvas toma el tamaño de la zona × la escala que se elija para ella */
export function paintProject(
  out: HTMLCanvasElement,
  project: Project,
  scaleFor: (area: Rect) => number,
  { transparent = false, crop = false } = {},
) {
  const area = paintedArea(project, crop);
  const scale = scaleFor(area);
  out.width = Math.max(1, Math.round(area.width * scale));
  out.height = Math.max(1, Math.round(area.height * scale));
  const ctx = out.getContext("2d")!;

  if (!transparent && project.sheet.color !== "transparent") {
    ctx.fillStyle = project.sheet.color;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.scale(scale, scale);
  ctx.translate(-area.x, -area.y);
  if (project.mode === "pixel-art") drawLayers(ctx, toPixelDoc(project).layers, drawPixels);
  else drawLayers(ctx, toSceneDoc(project).layers, drawScene);
}
