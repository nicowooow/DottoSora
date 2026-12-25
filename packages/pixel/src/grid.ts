// Cuadrícula de pixel art.
//
// El dibujo es una cuadrícula de width × height celdas. Cada celda tiene
// un color o null (transparente). Se guarda en un array plano:
//   índice = y * width + x
//
// Las funciones NO modifican la cuadrícula: devuelven una nueva.
// Así funciona bien con el historial de @dottosora/core (deshacer/rehacer).
import type { Color, Point } from "@dottosora/core";

export type PixelGrid = {
  width: number;
  height: number;
  pixels: (Color | null)[];
};

// iniciamos el grid con su alto y ancho
export function createGrid(width: number, height: number): PixelGrid {
  return { width, height, pixels: Array(width * height).fill(null) };
}

// para comprobar si esta dento de la cuadricula o el grid para el dibujo de los pixeles
function inside(grid: PixelGrid, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height;
}

// obtenemos el color del pixel
export function getPixel(grid: PixelGrid, x: number, y: number): Color | null {
  return inside(grid, x, y) ? grid.pixels[y * grid.width + x] : null;
}

/** Pinta una celda (color = null para borrar). Fuera de la cuadrícula no hace nada. */
export function setPixel(
  grid: PixelGrid,
  x: number,
  y: number,
  color: Color | null,
): PixelGrid {
  if (!inside(grid, x, y) || getPixel(grid, x, y) === color) return grid;
  const pixels = grid.pixels.slice();
  pixels[y * grid.width + x] = color;
  return { ...grid, pixels };
}

/** Pinta muchas celdas de una vez (una sola copia). Las de fuera se ignoran */
export function setPixels(
  grid: PixelGrid,
  cells: { x: number; y: number }[],
  color: Color | null,
): PixelGrid {
  const changed = cells.filter(
    (c) => inside(grid, c.x, c.y) && getPixel(grid, c.x, c.y) !== color,
  );
  if (changed.length === 0) return grid;
  const pixels = grid.pixels.slice();
  for (const c of changed) pixels[c.y * grid.width + c.x] = color;
  return { ...grid, pixels };
}

/**
 * Posición del ratón en el <canvas> (px) → celda de la cuadrícula.
 * `cellSize` = cuántos px de pantalla mide cada píxel del dibujo (el zoom).
 */
export function pointToCell(
  point: Point,
  cellSize: number,
): { x: number; y: number } {
  return {
    x: Math.floor(point.x / cellSize),
    y: Math.floor(point.y / cellSize),
  };
}

/** Pinta la cuadrícula entera en el canvas, cada píxel como un cuadrado de `cellSize` px */
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  grid: PixelGrid,
  cellSize: number,
): void {
  ctx.imageSmoothingEnabled = false; // bordes nítidos, sin difuminar
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const color = grid.pixels[y * grid.width + x];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }
}
