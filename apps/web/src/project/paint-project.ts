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

export type Frame = {
  /**
   * "all" = la hoja, o todo lo dibujado si es infinito · "drawn" = solo lo
   * dibujado, sin el resto de la hoja · Rect = una zona elegida
   */
  what: "all" | "drawn" | Rect;
  /** Espacio vacío alrededor, en px del dibujo (celdas en Pixel Art) */
  margin: number;
};

/** En infinito, un poco de aire: lo dibujado no toca el borde */
export const defaultFrame = (project: Project): Frame => ({
  what: "all",
  margin: project.sheet.kind === "infinite" && project.mode !== "pixel-art" ? 20 : 0,
});

/** inside = lo que se ve del dibujo · area = eso y el margen */
export function frameArea(project: Project, { what, margin }: Frame) {
  const inside = typeof what === "object" ? what : contentArea(project, what === "drawn");
  return { inside, area: margin > 0 ? growRect(inside, margin) : inside };
}

function contentArea(project: Project, drawn: boolean): Rect {
  const size = sheetSize(project);
  if (size && !drawn) return { x: 0, y: 0, ...size };
  const nothing = { x: 0, y: 0, width: 1, height: 1 };
  const union = (rects: (Rect | null)[]) => unionRects(rects.filter((r) => r !== null)) ?? nothing;
  if (project.mode === "pixel-art") {
    return union(toPixelDoc(project).layers.map((l) => l.visible ? pixelBounds(l.content) : null));
  }
  return union(toSceneDoc(project).layers.map((l) => l.visible ? visibleBounds(l.content) : null));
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
  { transparent = false, frame = defaultFrame(project) }: { transparent?: boolean; frame?: Frame } = {},
) {
  const { inside, area } = frameArea(project, frame);
  const scale = scaleFor(area);
  out.width = Math.max(1, Math.round(area.width * scale));
  out.height = Math.max(1, Math.round(area.height * scale));
  const ctx = out.getContext("2d")!;

  if (!transparent && project.sheet.color !== "transparent") {
    ctx.fillStyle = project.sheet.color;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-area.x, -area.y);
  // Lo que se sale de la hoja o de la zona no asoma por el margen
  ctx.beginPath();
  ctx.rect(inside.x, inside.y, inside.width, inside.height);
  ctx.clip();
  if (project.mode === "pixel-art") drawLayers(ctx, toPixelDoc(project).layers, drawPixels);
  else drawLayers(ctx, toSceneDoc(project).layers, drawScene);
  ctx.restore();
}
