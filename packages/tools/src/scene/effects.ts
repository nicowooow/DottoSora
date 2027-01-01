// Sombra y brillo (neón) de formas, textos e imágenes. Se preparan una vez en una
// imagen aparte y se guardan: calcular el difuminado en cada repintado va lento.
import { canvasOptions, growRect, onPainterChange, unionRects, type Color, type Rect } from "@dottosora/core";
import type { SceneElement } from "./elements";

/** Medidas en px del dibujo. dx, dy = cuánto se separa del elemento */
export type Effect = { color: Color; blur: number; dx: number; dy: number };

type Effects = { shadow?: Effect; glow?: Effect };
export const effectsOf = (el: SceneElement): Effects => el as Effects;

/** De atrás adelante. El brillo son dos: uno ancho y otro pegado, como un neón */
export function effectPasses({ shadow, glow }: Effects): Effect[] {
  return [...(shadow ? [shadow] : []), ...(glow ? [glow, { ...glow, blur: glow.blur / 2 }] : [])];
}

/** Lo que ocupa con sus sombras. bounds = lo que ocupa sin ellas */
export function boundsWithEffects(el: SceneElement, bounds: Rect): Rect {
  const passes = effectPasses(effectsOf(el)).map(({ blur, dx, dy }) => {
    const spread = growRect(bounds, blur * 1.5 + 1);
    return { ...spread, x: spread.x + dx, y: spread.y + dy };
  });
  return passes.length > 0 ? unionRects([bounds, ...passes])! : bounds;
}

let off = false;
/** Pinta sin sombras: para el bote, que se pararía en ellas como si fueran líneas */
export function withoutEffects(paint: () => void) {
  off = true;
  try {
    paint();
  } finally {
    off = false;
  }
}

const MAX_SIDE = 4096;
/** Px que se guardan entre todas (4 bytes cada uno) */
const MAX_KEPT = 40_000_000;

type Halo = { canvas: HTMLCanvasElement; area: Rect; scale: number; version: unknown };
const halos = new Map<SceneElement, Halo>();
let keptPixels = 0;

const drop = (el: SceneElement) => {
  const halo = halos.get(el);
  if (!halo) return;
  halos.delete(el);
  keptPixels -= halo.canvas.width * halo.canvas.height;
};
onPainterChange(() => {
  halos.clear();
  keptPixels = 0;
});

const isSeen = (ctx: CanvasRenderingContext2D, { x, y, width, height }: Rect) => {
  const m = ctx.getTransform();
  const xs = [x, x + width].flatMap((px) => [y, y + height].map((py) => m.a * px + m.c * py + m.e));
  const ys = [x, x + width].flatMap((px) => [y, y + height].map((py) => m.b * px + m.d * py + m.f));
  return (
    Math.max(...xs) > 0 && Math.min(...xs) < ctx.canvas.width &&
    Math.max(...ys) > 0 && Math.min(...ys) < ctx.canvas.height
  );
};

/**
 * Pinta las sombras de un elemento, antes que él. draw lo pinta entero.
 * version: algo que cambia si se ve distinto siendo el mismo (llegó su letra)
 */
export function drawEffects(
  ctx: CanvasRenderingContext2D,
  el: SceneElement,
  bounds: Rect,
  version: unknown,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const passes = effectPasses(effectsOf(el));
  if (off || passes.length === 0) return;
  const area = boundsWithEffects(el, growRect(bounds, 1));
  if (!isSeen(ctx, area)) return;

  const { a, b, c, d } = ctx.getTransform();
  // A saltos del doble: acercarse un poco no obliga a prepararla otra vez
  const wanted = 2 ** Math.ceil(Math.log2(Math.sqrt(Math.abs(a * d - b * c)) || 1));
  // Lo difuminado no tiene detalle que perder: basta con pocos px
  const detail = Math.max(...passes.map(({ blur }) => 12 / blur));
  const scale = Math.min(wanted, detail, MAX_SIDE / Math.max(area.width, area.height));

  let halo = halos.get(el);
  if (halo?.scale !== scale || halo.version !== version) {
    drop(el);
    halo = { canvas: makeHalo(area, scale, passes, draw), area, scale, version };
    keptPixels += halo.canvas.width * halo.canvas.height;
  } else halos.delete(el); // se vuelve a poner: la última usada, al final
  halos.set(el, halo);
  for (const old of halos.keys()) {
    if (keptPixels <= MAX_KEPT || old === el) break;
    drop(old);
  }
  const { canvas } = halo;
  ctx.drawImage(canvas, area.x, area.y, canvas.width / scale, canvas.height / scale);
}

function makeHalo(area: Rect, scale: number, passes: Effect[], draw: (ctx: CanvasRenderingContext2D) => void) {
  const newCanvas = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(area.width * scale));
    canvas.height = Math.max(1, Math.ceil(area.height * scale));
    return { canvas, ctx: canvas.getContext("2d", canvasOptions())! };
  };
  // Primero el elemento entero: si no, el borde haría sombra sobre su relleno
  const shape = newCanvas();
  shape.ctx.scale(scale, scale);
  shape.ctx.translate(-area.x, -area.y);
  draw(shape.ctx);

  const { canvas, ctx } = newCanvas();
  for (const { color, blur, dx, dy } of passes) {
    // Se pinta fuera, a la izquierda, y solo su sombra cae dentro
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * scale;
    ctx.shadowOffsetX = canvas.width + dx * scale;
    ctx.shadowOffsetY = dy * scale;
    ctx.drawImage(shape.canvas, -canvas.width, 0);
  }
  return canvas;
}
