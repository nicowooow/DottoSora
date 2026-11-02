// Dibuja la "hoja" en el canvas según el proyecto.
//   Infinito → no hay hoja: el fondo CSS del canvas es el color de la hoja.
//   Normal   → el fondo CSS es el color de Ajustes (lo de fuera) y la hoja
//              se pinta centrada encima, escalada para que quepa en pantalla.
import { toPx } from "./presets";
import type { Project } from "./types";

export type Rect = { x: number; y: number; width: number; height: number };

/** Color del fondo CSS del <canvas> */
export function canvasBackground(project: Project | null, colorPage: string) {
  if (!project || project.sheet.kind === "normal") return colorPage;
  return project.sheet.color === "transparent" ? colorPage : project.sheet.color;
}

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
 * Este Rect te servirá luego para saber si el puntero está DENTRO de la hoja.
 */
export function fitSheet(
  viewWidth: number,
  viewHeight: number,
  project: Project,
  margin = 64,
): Rect | null {
  const size = sheetSize(project);
  if (!size) return null;

  const fit = Math.min(
    (viewWidth - margin * 2) / size.width,
    (viewHeight - margin * 2) / size.height,
  );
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
  project: Project,
) {
  if (project.sheet.color !== "transparent") {
    ctx.fillStyle = project.sheet.color;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    return;
  }

  const square = 8;
  for (let y = 0; y < rect.height; y += square) {
    for (let x = 0; x < rect.width; x += square) {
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
