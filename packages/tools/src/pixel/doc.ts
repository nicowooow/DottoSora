// El dibujo de Pixel Art: una cuadrícula + dónde empieza + el fondo.
// En un lienzo infinito la cuadrícula crece sola al pintar fuera de ella.
// Las herramientas usan celdas del DIBUJO; aquí se traducen a la cuadrícula.
import type { Color, Point, Rect } from "@dottosora/core";
import {
  createGrid, floodCells, getPixel, setPixels,
  type Cell, type PixelGrid,
} from "@dottosora/pixel";

export type PixelDoc = {
  grid: PixelGrid;
  /** Celda del dibujo donde está la esquina (0, 0) de la cuadrícula */
  origin: Cell;
  infinite: boolean;
  background: Color;
};

const CHUNK = 32; // crece de 32 en 32 para no copiarla en cada píxel
const MAX_SIDE = 1024; // tope de celdas por lado, para no agotar la memoria

export const cellAt = (p: Point): Cell => ({ x: Math.floor(p.x), y: Math.floor(p.y) });

type Placed = Pick<PixelDoc, "grid" | "origin">;

const toGrid = (doc: Placed, c: Cell): Cell => ({ x: c.x - doc.origin.x, y: c.y - doc.origin.y });

export function getCell(doc: Placed, c: Cell): Color | null {
  const g = toGrid(doc, c);
  return getPixel(doc.grid, g.x, g.y);
}

/** Agranda la cuadrícula para que quepan las celdas (solo lienzo infinito) */
function growToFit(doc: PixelDoc, cells: Cell[]): PixelDoc {
  const { grid, origin } = doc;
  let x0 = origin.x, y0 = origin.y, x1 = origin.x + grid.width, y1 = origin.y + grid.height;
  for (const c of cells) {
    x0 = Math.min(x0, Math.floor(c.x / CHUNK) * CHUNK);
    y0 = Math.min(y0, Math.floor(c.y / CHUNK) * CHUNK);
    x1 = Math.max(x1, Math.ceil((c.x + 1) / CHUNK) * CHUNK);
    y1 = Math.max(y1, Math.ceil((c.y + 1) / CHUNK) * CHUNK);
  }
  const width = x1 - x0, height = y1 - y0;
  if (width === grid.width && height === grid.height) return doc;
  if (width > MAX_SIDE || height > MAX_SIDE) return doc; // lo de fuera no se pinta

  const next = createGrid(width, height);
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      next.pixels[(y + origin.y - y0) * width + x + origin.x - x0] = grid.pixels[y * grid.width + x];
    }
  }
  return { ...doc, grid: next, origin: { x: x0, y: y0 } };
}

/** Pinta celdas (color = null para borrar) */
export function paintCells(doc: PixelDoc, cells: Cell[], color: Color | null): PixelDoc {
  const base = doc.infinite && color !== null ? growToFit(doc, cells) : doc;
  const grid = setPixels(base.grid, cells.map((c) => toGrid(base, c)), color);
  return grid === base.grid ? doc : { ...base, grid };
}

/** Pinta celdas de varios colores, con una sola copia: una foto tiene miles */
export function paintPixels(doc: PixelDoc, cells: (Cell & { color: Color })[]): PixelDoc {
  if (cells.length === 0) return doc;
  const base = doc.infinite ? growToFit(doc, cells) : doc;
  const { width, height } = base.grid;
  const pixels = base.grid.pixels.slice();
  for (const c of cells) {
    const { x, y } = toGrid(base, c);
    if (x >= 0 && y >= 0 && x < width && y < height) pixels[y * width + x] = c.color;
  }
  return { ...base, grid: { ...base.grid, pixels } };
}

/** Una cuadrícula solo con estas celdas */
export function cellsContent(cells: (Cell & { color: Color })[]): Placed {
  const empty = { grid: createGrid(0, 0), origin: { x: 0, y: 0 }, infinite: true, background: "" };
  const { grid, origin } = paintPixels(empty, cells);
  return { grid, origin };
}

/**
 * Bote de pintura. En infinito, una zona abierta cambia el fondo.
 * contiguous = false: todas las celdas del mismo color, aunque no se toquen.
 * only: cuáles de esas celdas se pintan (trama).
 */
export function fillFrom(
  doc: PixelDoc,
  cell: Cell,
  color: Color,
  contiguous: boolean,
  only: (cells: Cell[]) => Cell[] = (cells) => cells,
): PixelDoc {
  const start = toGrid(doc, cell);
  const target = getCell(doc, cell);
  // Lo vacío siempre va por zonas: "todo lo vacío" taparía el dibujo entero
  if (!contiguous && target !== null) {
    const { width } = doc.grid;
    const same = doc.grid.pixels.flatMap((c, i) =>
      c === target ? [{ x: (i % width) + doc.origin.x, y: Math.floor(i / width) + doc.origin.y }] : [],
    );
    return paintCells(doc, only(same), color);
  }
  const { cells, touchesEdge } = floodCells(doc.grid, start.x, start.y);
  if (doc.infinite && touchesEdge && target === null) {
    return doc.background === color ? doc : { ...doc, background: color };
  }
  // En celdas del dibujo: la trama encaja con la del lápiz
  const inDoc = cells.map((c) => ({ x: c.x + doc.origin.x, y: c.y + doc.origin.y }));
  return paintCells(doc, only(inDoc), color);
}

/** Zona ocupada, en celdas (null = vacío) */
export function pixelBounds(doc: Placed): Rect | null {
  const { width, height, pixels } = doc.grid;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  pixels.forEach((color, i) => {
    if (!color) return;
    const x = i % width, y = Math.floor(i / width);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  });
  if (x1 < 0) return null;
  return { x: x0 + doc.origin.x, y: y0 + doc.origin.y, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}
