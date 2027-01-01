// Pinta la escena. ctx ya viene con el zoom y el desplazamiento puestos.
import { drawStroke } from "@dottosora/canvas";
import { canvasOptions, onPainterChange } from "@dottosora/core";
import { drawShape } from "@dottosora/vector";
import {
  centerOf, elementBounds, isRotated,
  type AreaElement, type ImageElement, type SceneElement,
} from "./elements";
import { drawEffects } from "./effects";
import { wholeBox } from "./image-crop";
import { imageOf } from "./images";
import { drawText, layoutText } from "./text-layout";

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
  if ("shadow" in el || "glow" in el) {
    const version = el.type === "text" ? layoutText(el) : el.type === "image" && imageOf(el.src);
    drawEffects(ctx, el, elementBounds(el), version, (target) => drawTurned(target, el));
  }
  drawTurned(ctx, el);
}

function drawTurned(ctx: CanvasRenderingContext2D, el: SceneElement) {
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
    if (el.radius || el.crop) clipImage(ctx, el);
    // Recortada: se pinta entera, y solo se ve lo de dentro
    const whole = wholeBox({ ...el, flipX: false, flipY: false, x: -el.width / 2, y: -el.height / 2 });
    ctx.drawImage(image, whole.x, whole.y, whole.width, whole.height);
    ctx.restore();
  } else if (el.type === "text") {
    ctx.save();
    ctx.globalAlpha *= el.opacity ?? 1;
    drawText(ctx, el);
    ctx.restore();
  } else {
    drawShape(ctx, el);
  }
}

/** ctx ya con el centro de la imagen en el 0 */
function clipImage(ctx: CanvasRenderingContext2D, { width, height, radius = 0 }: ImageElement) {
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, Math.min(radius, width / 2, height / 2));
  ctx.clip();
}

let layer: CanvasRenderingContext2D | null = null;
onPainterChange(() => (layer = null));

export function drawScene(ctx: CanvasRenderingContext2D, elements: SceneElement[]) {
  if (!elements.some((el) => el.type === "stroke" && el.erase)) {
    elements.forEach((el) => drawElement(ctx, el));
    return;
  }
  // Con goma se pinta en una capa aparte: si no, borraría también la hoja
  layer ??= document.createElement("canvas").getContext("2d", canvasOptions())!;
  for (const part of erasedParts(elements)) {
    layer.canvas.width = ctx.canvas.width; // cambiar el tamaño también la limpia
    layer.canvas.height = ctx.canvas.height;
    layer.setTransform(ctx.getTransform());
    for (const el of part) drawElement(layer, el);

    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();
  }
}

/**
 * Tramos seguidos a los que borran las mismas gomas, cada uno con las suyas. Sin
 * nada que alguna goma respete (estaba bloqueado) sale uno solo, con todo.
 */
function erasedParts(elements: SceneElement[]): SceneElement[][] {
  const erasers = elements.filter((el) => el.type === "stroke" && el.erase && el.spares);
  if (erasers.length === 0) return [elements];
  const sparedBy = new Map<string, string[]>();
  for (const eraser of erasers) {
    for (const id of (eraser.type === "stroke" && eraser.spares) || []) {
      sparedBy.set(id, [...(sparedBy.get(id) ?? []), eraser.id]);
    }
  }
  const parts: { key: string; spared: Set<string>; from: number; to: number }[] = [];
  elements.forEach((el, i) => {
    if (el.type === "stroke" && el.erase) return;
    const ids = sparedBy.get(el.id) ?? [];
    const key = ids.join();
    const last = parts.at(-1);
    if (last?.key === key) last.to = i;
    else parts.push({ key, spared: new Set(ids), from: i, to: i });
  });
  return parts.map(({ spared, from, to }) =>
    elements.filter((el, i) =>
      el.type === "stroke" && el.erase ? i > from && !spared.has(el.id) : i >= from && i <= to,
    ),
  );
}
