// Lo que cambia en las capas de Pixel Art, donde hay celdas.
import { unionRects, type Color } from "@dottosora/core";
import { createGrid, type Cell, type PixelGrid } from "@dottosora/pixel";
import { drawLayers, newLayer, type Layer, type LayerActions, type LayeredDoc } from "../layers";
import { fitThumb } from "../shared/thumb";
import { cellsContent, getCell, paintPixels, pixelBounds, type PixelDoc } from "./doc";
import { drawPixels } from "./draw";

/** origin = celda del dibujo donde empieza la cuadrícula */
export type PixelContent = { grid: PixelGrid; origin: Cell };
export type PixelLayer = Layer<PixelContent>;
export type PixelLayers = LayeredDoc<PixelContent>;

export const pixelLens = (infinite: boolean) => ({
  view: ({ grid, origin }: PixelContent, background: Color): PixelDoc => ({
    grid, origin, infinite, background,
  }),
  content: ({ grid, origin }: PixelDoc): PixelContent => ({ grid, origin }),
});

/** El color que se ve en una celda, de arriba abajo; null = vacía en todas las capas */
export function cellInLayers({ layers }: PixelLayers, cell: Cell): Color | null {
  for (const layer of layers.toReversed()) {
    const color = layer.visible && getCell(layer.content, cell);
    if (color) return color;
  }
  return null;
}

/** size: celdas de la hoja; null = infinita */
export const pixelLayerActions = (
  size: { width: number; height: number } | null,
  limit: (color: Color) => Color,
): LayerActions<PixelContent> => ({
  empty: () => ({
    grid: size ? createGrid(size.width, size.height) : createGrid(0, 0),
    origin: { x: 0, y: 0 },
  }),
  isEmpty: (content) => pixelBounds(content) === null,
  copy: (content) => content, // nunca se modifica: se puede compartir
  adopt({ grid, origin }) {
    const cells = grid.pixels.flatMap((color, i) =>
      color
        ? [{ x: (i % grid.width) + origin.x, y: Math.floor(i / grid.width) + origin.y, color: limit(color) }]
        : [],
    );
    if (!size) return cellsContent(cells);
    // La hoja puede ser de otro tamaño: lo que no quepa se queda fuera
    const empty = { grid: createGrid(size.width, size.height), origin: { x: 0, y: 0 } };
    const { grid: painted } = paintPixels({ ...empty, infinite: false, background: "" }, cells);
    return { ...empty, grid: painted };
  },
  merge(lower, upper, background) {
    const rects = [lower, upper].map(({ content: { grid, origin } }) => ({
      ...origin, width: grid.width, height: grid.height,
    }));
    const area = unionRects(rects.filter((r) => r.width > 0 && r.height > 0));
    if (!area) return lower;
    // Las dos recortadas a la misma: entre ellas no se recortan
    const pair = [{ ...lower, clip: false }, { ...upper, clip: upper.clip && !lower.clip }];
    const read = (color: Color | null) => {
      const canvas = document.createElement("canvas");
      canvas.width = area.width;
      canvas.height = area.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      if (color && color !== "transparent") {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, area.width, area.height);
      }
      ctx.translate(-area.x, -area.y);
      drawLayers(ctx, pair, drawPixels);
      return ctx.getImageData(0, 0, area.width, area.height).data;
    };
    // Una celda no puede ser transparente a medias: toma el color que se ve,
    // ya mezclado con el fondo
    const alone = read(null), seen = read(background);
    const grid = createGrid(area.width, area.height);
    grid.pixels = grid.pixels.map((_, i) =>
      alone[i * 4 + 3] === 0 ? null : limit(toHex(seen, i * 4)),
    );
    return { ...newLayer(lower.name, { grid, origin: { x: area.x, y: area.y } }), clip: lower.clip };
  },
  withoutBackdrop: (content) => content,
  drawThumb(canvas, content) {
    const area = size ? { x: 0, y: 0, ...size } : pixelBounds(content);
    const ctx = fitThumb(canvas, area);
    if (ctx) drawPixels(ctx, content);
  },
});

/** Un píxel de getImageData → "#rrggbb" */
export const toHex = (data: Uint8ClampedArray, at: number): Color =>
  `#${[0, 1, 2].map((i) => data[at + i].toString(16).padStart(2, "0")).join("")}`;
