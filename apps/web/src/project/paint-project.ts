// Pinta un proyecto entero en un canvas, sin editor: para exportar y para las miniaturas.
//   Hoja normal → la hoja (ej. 1920×1080, o 32×32 en Pixel Art)
//   Infinito    → lo dibujado, con un margen
import { growRect, rectsTouch, unionRects, type Rect } from "@dottosora/core";
import {
  drawLayers, drawPixels, drawScene, loadFormulas, loadImage, pixelBounds, textFont, visibleBounds,
  type SceneElement,
} from "@dottosora/tools";
import { toPixelDoc, toSceneDoc } from "@/drawing/project-doc";
import { canvasBackground, drawSheet, sheetSize } from "./sheet";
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

/** Con otra letra en su lugar mediría distinto, y se pintaría mal */
export async function loadTextFonts(elements: SceneElement[]) {
  const fonts = new Set(elements.flatMap((el) =>
    el.type === "text"
      ? [textFont(el), ...(el.spans ?? []).map((span) => textFont({ ...el, size: 16, bold: span.bold ?? el.bold }))]
      : [],
  ));
  // Una que ya no está no impide seguir: sale con la de reserva
  await Promise.all([...fonts].map((font) => document.fonts.load(font).catch(() => {})));
}

/** Las fotos pegadas, las letras y las fórmulas tardan un momento en poder pintarse: esperar antes de paintProject */
export async function loadProjectImages(project: Project) {
  if (project.mode === "pixel-art") return;
  await loadSceneAssets(toSceneDoc(project).layers.flatMap((l) => l.content));
}

export async function loadSceneAssets(elements: SceneElement[]) {
  await loadTextFonts(elements);
  await Promise.all(
    elements.flatMap((el) =>
      el.type === "image" ? [loadImage(el.src)] : el.type === "text" && el.latex ? [loadFormulas()] : [],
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
  drawContent(ctx, project);
  ctx.restore();
}

function drawContent(ctx: CanvasRenderingContext2D, project: Project) {
  if (project.mode === "pixel-art") drawLayers(ctx, toPixelDoc(project).layers, drawPixels);
  else drawLayers(ctx, toSceneDoc(project).layers, drawScene);
}

/**
 * Tal como se dejó en pantalla (project.view), con lo de alrededor de la hoja.
 * side = lado más largo, en px. false = no hay nada que enseñar ahí: no pinta
 */
export function paintLastView(out: HTMLCanvasElement, project: Project, side: number): boolean {
  let { view } = project;
  if (!view || !(view.width > 0 && view.height > 0)) return false;
  if (!rectsTouch(view, contentArea(project, false))) return false;
  const pixelArt = project.mode === "pixel-art";
  if (pixelArt) {
    // Celdas enteras: a trozos saldrían rendijas entre ellas
    const x = Math.floor(view.x), y = Math.floor(view.y);
    view = { x, y, width: Math.ceil(view.x + view.width) - x, height: Math.ceil(view.y + view.height) - y };
  }
  const fit = side / Math.max(view.width, view.height);
  const scale = pixelArt && fit >= 1 ? Math.floor(fit) : fit;
  out.width = Math.max(1, Math.round(view.width * scale));
  out.height = Math.max(1, Math.round(view.height * scale));
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = canvasBackground(project);
  ctx.fillRect(0, 0, out.width, out.height);

  ctx.save();
  const sheet = sheetSize(project);
  if (sheet) {
    const rect = {
      x: -view.x * scale, y: -view.y * scale, width: sheet.width * scale, height: sheet.height * scale,
    };
    drawSheet(ctx, rect, project.sheet.color, out);
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
    ctx.clip();
  }
  ctx.scale(scale, scale);
  ctx.translate(-view.x, -view.y);
  drawContent(ctx, project);
  ctx.restore();
  return true;
}
