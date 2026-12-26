// Pinta la cuadrícula. ctx ya viene con el zoom: 1 unidad = 1 celda.
import { canvasOptions, onPainterChange } from "@dottosora/core";
import { drawGrid, type PixelGrid } from "@dottosora/pixel";
import type { PixelDoc } from "./doc";

// Se pinta 1 celda = 1 px en un canvas aparte y se amplía de golpe: es más
// rápido y con zoom no entero no deja rayitas entre celdas
let images = new WeakMap<PixelGrid, HTMLCanvasElement>();
onPainterChange(() => (images = new WeakMap()));

function gridImage(grid: PixelGrid) {
  let image = images.get(grid);
  if (!image) {
    image = document.createElement("canvas");
    image.width = grid.width;
    image.height = grid.height;
    drawGrid(image.getContext("2d", canvasOptions())!, grid, 1);
    images.set(grid, image);
  }
  return image;
}

export function drawPixels(ctx: CanvasRenderingContext2D, doc: Pick<PixelDoc, "grid" | "origin">) {
  if (doc.grid.width === 0 || doc.grid.height === 0) return; // drawImage daría error
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(gridImage(doc.grid), doc.origin.x, doc.origin.y);
}
