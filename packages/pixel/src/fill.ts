// Bote de pintura.
import { getPixel, type PixelGrid } from "./grid";
import type { Cell } from "./raster";

/**
 * Celdas del mismo color conectadas con (x, y) por los lados (no en diagonal).
 * touchesEdge = la zona llega al borde de la cuadrícula (en un lienzo infinito
 * significa que está abierta).
 */
export function floodCells(
  grid: PixelGrid,
  x: number,
  y: number,
): { cells: Cell[]; touchesEdge: boolean } {
  const { width, height } = grid;
  const cells: Cell[] = [];
  let touchesEdge = false;
  if (x < 0 || y < 0 || x >= width || y >= height) return { cells, touchesEdge: true };

  const target = getPixel(grid, x, y);
  const seen = new Uint8Array(width * height);
  const stack = [y * width + x]; // pila y no recursión: 256×256 desbordaría
  seen[stack[0]] = 1;

  while (stack.length > 0) {
    const i = stack.pop()!;
    const cx = i % width, cy = Math.floor(i / width);
    cells.push({ x: cx, y: cy });
    if (cx === 0 || cy === 0 || cx === width - 1 || cy === height - 1) touchesEdge = true;

    const visit = (next: number) => {
      if (seen[next] || grid.pixels[next] !== target) return;
      seen[next] = 1;
      stack.push(next);
    };
    if (cx > 0) visit(i - 1);
    if (cx < width - 1) visit(i + 1);
    if (cy > 0) visit(i - width);
    if (cy < height - 1) visit(i + width);
  }
  return { cells, touchesEdge };
}
