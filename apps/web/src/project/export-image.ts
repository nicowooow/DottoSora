// Exportar el dibujo como PNG. Se pinta de nuevo a su tamaño real, así que
// no depende del zoom ni de lo que se vea en pantalla.
//   Hoja normal → la hoja (ej. 1920×1080, o 32×32 en Pixel Art)
//   Infinito    → lo dibujado, con un margen
import { growRect, unionRects, type Rect } from "@dottosora/core";
import { drawPixels, drawScene, elementBounds, pixelBounds } from "@dottosora/tools";
import { toPixelDoc, toSceneDoc } from "@/drawing/project-doc";
import { sheetSize } from "./sheet";
import type { Project } from "./types";

/** Límite de los navegadores para el lado de un canvas */
const MAX_SIDE = 16_384;

/** Nombre de archivo válido en Windows/Mac (quita / \ : * ? " < > | ,) */
export function fileName(project: Project) {
  return project.name.replace(/[\\/:*?"<>|,]/g, "-").trim() || "dibujo";
}

/** Qué zona del dibujo se exporta */
function exportArea(project: Project): Rect {
  const size = sheetSize(project);
  if (size) return { x: 0, y: 0, ...size };
  if (project.mode === "pixel-art") {
    return pixelBounds(toPixelDoc(project)) ?? { x: 0, y: 0, width: 1, height: 1 };
  }
  const drawn = unionRects(toSceneDoc(project).elements.map(elementBounds));
  return growRect(drawn ?? { x: 0, y: 0, width: 1, height: 1 }, 20);
}

export function exportImage(project: Project): Promise<Blob> {
  const area = exportArea(project);
  const scale = Math.min(1, MAX_SIDE / Math.max(area.width, area.height));
  const out = document.createElement("canvas");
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

  return new Promise((resolve, reject) =>
    out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}
