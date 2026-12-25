// Pinta la escena. ctx ya viene con el zoom y el desplazamiento puestos.
import { drawStroke } from "@dottosora/canvas";
import { drawShape } from "@dottosora/vector";
import {
  centerOf, isRotated, TEXT_LINE_HEIGHT, textFont,
  type AreaElement, type SceneElement,
} from "./elements";
import { imageOf } from "./images";

// Como los elementos no se modifican (se crean nuevos), vale mientras exista
// ese mismo objeto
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
  if (isRotated(el) && el.rotation) {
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
    drawStroke(ctx, el);
    ctx.restore();
  } else if (el.type === "area") {
    ctx.save();
    ctx.globalAlpha *= el.opacity ?? 1;
    ctx.fillStyle = el.color;
    ctx.fill(areaPath(el), "evenodd"); // evenodd: los huecos quedan vacíos
    ctx.restore();
  } else if (el.type === "image") {
    const image = imageOf(el.src);
    if (!image) return; // al llegar se repinta (onImageLoad)
    ctx.save();
    ctx.globalAlpha *= el.opacity ?? 1;
    ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
    ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    ctx.drawImage(image, -el.width / 2, -el.height / 2, el.width, el.height);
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
