// Pinta la escena. ctx ya viene con el zoom y el desplazamiento puestos.
import { strokeToPath } from "@dottosora/canvas";
import { drawShape } from "@dottosora/vector";
import {
  TEXT_LINE_HEIGHT, textFont,
  type SceneElement, type StrokeElement,
} from "./elements";

// El contorno de un trazo es caro de calcular. Como los elementos no se
// modifican (se crean nuevos), vale mientras exista ese mismo objeto.
const paths = new WeakMap<StrokeElement, Path2D>();
function strokePath(el: StrokeElement) {
  let path = paths.get(el);
  if (!path) paths.set(el, (path = strokeToPath(el)));
  return path;
}

function drawElement(ctx: CanvasRenderingContext2D, el: SceneElement) {
  if (el.type === "stroke") {
    ctx.save();
    if (el.erase) ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha *= el.opacity ?? 1;
    ctx.fillStyle = el.color;
    ctx.fill(strokePath(el));
    ctx.restore();
  } else if (el.type === "text") {
    ctx.save();
    ctx.globalAlpha *= el.opacity ?? 1;
    ctx.font = textFont(el);
    ctx.textBaseline = "top";
    ctx.fillStyle = el.color;
    el.text
      .split("\n")
      .forEach((line, i) => ctx.fillText(line, el.x, el.y + i * el.size * TEXT_LINE_HEIGHT));
    ctx.restore();
  } else {
    drawShape(ctx, el);
  }
}

let layer: CanvasRenderingContext2D | null = null;

export function drawScene(ctx: CanvasRenderingContext2D, elements: SceneElement[]) {
  if (!elements.some((el) => el.type === "stroke" && el.erase)) {
    elements.forEach((el) => drawElement(ctx, el));
    return;
  }
  // Con goma se pinta en una capa aparte: si no, borraría también la hoja
  layer ??= document.createElement("canvas").getContext("2d")!;
  layer.canvas.width = ctx.canvas.width; // cambiar el tamaño también la limpia
  layer.canvas.height = ctx.canvas.height;
  layer.setTransform(ctx.getTransform());
  for (const el of elements) drawElement(layer, el);

  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(layer.canvas, 0, 0);
  ctx.restore();
}
