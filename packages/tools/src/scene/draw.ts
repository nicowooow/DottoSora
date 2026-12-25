// Pinta la escena. ctx ya viene con el zoom y el desplazamiento puestos.
import { strokeFill, strokeToPath } from "@dottosora/canvas";
import { drawShape } from "@dottosora/vector";
import {
  centerOf, TEXT_LINE_HEIGHT, textFont,
  type AreaElement, type SceneElement, type StrokeElement,
} from "./elements";

// El contorno de un trazo es caro de calcular. Como los elementos no se
// modifican (se crean nuevos), vale mientras exista ese mismo objeto.
const paths = new WeakMap<StrokeElement, Path2D>();
function strokePath(el: StrokeElement) {
  let path = paths.get(el);
  if (!path) paths.set(el, (path = strokeToPath(el)));
  return path;
}

const areas = new WeakMap<AreaElement, Path2D>();
function areaPath(el: AreaElement) {
  let path = areas.get(el);
  if (!path) {
    path = new Path2D();
    for (const ring of el.rings) {
      ring.forEach((p, i) => (i === 0 ? path!.moveTo(p.x, p.y) : path!.lineTo(p.x, p.y)));
      path.closePath();
    }
    areas.set(el, path);
  }
  return path;
}

function drawElement(ctx: CanvasRenderingContext2D, el: SceneElement) {
  if (el.hidden) return;
  if ("rotation" in el && el.rotation) {
    const { x, y } = centerOf(el);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.translate(-x, -y);
    drawStraight(ctx, el);
    ctx.restore();
  } else {
    drawStraight(ctx, el);
  }
}

function drawStraight(ctx: CanvasRenderingContext2D, el: SceneElement) {
  if (el.type === "stroke") {
    ctx.save();
    if (el.erase) ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha *= el.opacity ?? 1;
    ctx.fillStyle = strokeFill(el);
    ctx.fill(strokePath(el));
    ctx.restore();
  } else if (el.type === "area") {
    ctx.save();
    ctx.globalAlpha *= el.opacity ?? 1;
    ctx.fillStyle = el.color;
    ctx.fill(areaPath(el), "evenodd"); // evenodd: los huecos quedan vacíos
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
