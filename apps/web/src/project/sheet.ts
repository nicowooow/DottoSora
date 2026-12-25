// Dibuja la "hoja" en el canvas según el proyecto.
//   Infinito → no hay hoja: el fondo CSS del canvas es el color de la hoja.
//   Normal   → el fondo CSS es el color de alrededor (lo de fuera) y la hoja
//              se pinta centrada encima, escalada para que quepa en pantalla.
import type { Rect, Size } from "@dottosora/core";
import { toPx } from "./presets";
import type { Project } from "./types";
import { oldOutsideColor } from "@/settings/old-settings";

/** Color de alrededor de la hoja */
export const outsideColor = (project: Project) => project.sheet.outside ?? oldOutsideColor();

/** Color del fondo CSS del <canvas> */
export const canvasBackground = (project: Project) =>
  project.sheet.kind === "normal" || project.sheet.color === "transparent"
    ? outsideColor(project)
    : project.sheet.color;

/** Tamaño de la hoja en px (o celdas en Pixel Art). null = lienzo infinito */
export function sheetSize(project: Project) {
  if (project.sheet.kind === "infinite") return null;
  if (project.mode === "pixel-art") {
    return { width: project.width, height: project.height };
  }
  const { width, height, units, dpi } = project.size;
  return { width: toPx(width, units, dpi), height: toPx(height, units, dpi) };
}

/**
 * Dónde va la hoja en pantalla: centrada y escalada para caber con un margen.
 * En Pixel Art la escala es entera (cada píxel = N px exactos) para que se vea nítido.
 */
export function fitSheet(
  viewWidth: number,
  viewHeight: number,
  project: Project,
  margin = 64,
): Rect | null {
  const size = sheetSize(project);
  if (!size) return null;

  // Mínimo positivo: en una ventana diminuta el margen no cabe
  const fit = Math.max(0.01, Math.min(
    (viewWidth - margin * 2) / size.width,
    (viewHeight - margin * 2) / size.height,
  ));
  const scale =
    project.mode === "pixel-art" && fit >= 1 ? Math.floor(fit) : fit;

  const width = size.width * scale;
  const height = size.height * scale;
  return {
    x: Math.round((viewWidth - width) / 2),
    y: Math.round((viewHeight - height) / 2),
    width,
    height,
  };
}

/** Pinta la hoja. Si es transparente, pinta el típico tablero de cuadros */
export function drawSheet(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  color: string,
  view: Size,
) {
  if (color !== "transparent") {
    ctx.fillStyle = color;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    return;
  }

  const square = 8;
  // Solo los cuadros que se ven: con mucho zoom la hoja es enorme
  const first = (start: number) => Math.max(0, Math.floor(-start / square) * square);
  const endX = Math.min(rect.width, view.width - rect.x);
  const endY = Math.min(rect.height, view.height - rect.y);
  for (let y = first(rect.y); y < endY; y += square) {
    for (let x = first(rect.x); x < endX; x += square) {
      ctx.fillStyle = (x / square + y / square) % 2 === 0 ? "#3A3F47" : "#2A2E35";
      ctx.fillRect(
        rect.x + x,
        rect.y + y,
        Math.min(square, rect.width - x),
        Math.min(square, rect.height - y),
      );
    }
  }
}
