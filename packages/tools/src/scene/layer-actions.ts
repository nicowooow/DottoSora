// Lo que cambia en las capas de Canvas y Vectorial, donde hay elementos.
import { unionRects, type Point, type Rect, type Size } from "@dottosora/core";
import { drawLayers, newLayer, type Layer, type LayerActions, type LayeredDoc } from "../layers";
import { fitThumb } from "../shared/thumb";
import { drawScene } from "./draw";
import {
  copyElements, elementBounds, newId, topElementAt,
  type ImageElement, type SceneElement,
} from "./elements";
import { rememberImage } from "./images";

export type SceneLayer = Layer<SceneElement[]>;
export type SceneLayers = LayeredDoc<SceneElement[]>;

/** Al unir se pinta al doble, para que no se note al acercar */
const MERGE_SCALE = 2;
const MAX_SIDE = 4096;

/** Lo que ocupan los elementos que se ven; null = nada */
export const visibleBounds = (elements: SceneElement[]): Rect | null =>
  unionRects(elements.filter((el) => !el.hidden).map(elementBounds));

/** El elemento de más arriba que se ve bajo el punto, en cualquier capa */
export function elementInLayers(
  { layers }: SceneLayers,
  p: Point,
  tolerance: number,
  { inside, locked }: { inside: boolean; locked: boolean },
) {
  for (const layer of layers.toReversed()) {
    if (!layer.visible || (layer.locked && !locked)) continue;
    const element = topElementAt({ elements: layer.content, background: "" }, p, tolerance, { inside, locked });
    if (element) return { layer, element };
  }
  return null;
}

/** Pasa las dos capas a una sola imagen */
function flatten(lower: SceneLayer, upper: SceneLayer, sheet: Size | null): SceneLayer {
  const area = sheet ? { x: 0, y: 0, ...sheet } : visibleBounds([...lower.content, ...upper.content]);
  if (!area || area.width === 0 || area.height === 0) return { ...lower, content: [] };
  const scale = Math.min(MERGE_SCALE, MAX_SIDE / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(area.width * scale);
  canvas.height = Math.ceil(area.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.translate(-area.x, -area.y);
  // Las dos recortadas a la misma: entre ellas no se recortan
  const top = { ...upper, clip: upper.clip && !lower.clip };
  drawLayers(ctx, [{ ...lower, clip: false }, top], drawScene);
  const src = canvas.toDataURL("image/png");
  rememberImage(src, canvas);
  const image: ImageElement = {
    id: newId(),
    type: "image",
    src,
    x: area.x,
    y: area.y,
    width: canvas.width / scale,
    height: canvas.height / scale,
  };
  return { ...newLayer(lower.name, [image]), clip: lower.clip };
}

/** Superficie de un polígono */
const ringArea = (ring: Point[]) =>
  Math.abs(
    ring.reduce((sum, a, i) => {
      const b = ring[(i + 1) % ring.length];
      return sum + a.x * b.y - b.x * a.y;
    }, 0) / 2,
  );

const isPlain = (l: SceneLayer) =>
  l.visible && l.opacity === 1 && l.blend === "source-over";

export const sceneLayerActions = (sheet: Size | null): LayerActions<SceneElement[]> => ({
  empty: () => [],
  isEmpty: (elements) => elements.length === 0,
  copy: (elements) => copyElements(elements, 0, 0),
  adopt: (elements) => copyElements(elements, 0, 0),
  merge(lower, upper) {
    const erases = upper.content.some((el) => el.type === "stroke" && el.erase);
    // Juntar los elementos los deja editables, pero solo si se va a ver igual:
    // con transparencia, mezcla o goma hay que pasarlo a imagen
    if (isPlain(lower) && isPlain(upper) && upper.clip === lower.clip && !erases) {
      return { ...lower, content: [...lower.content, ...upper.content] };
    }
    return flatten(lower, upper, sheet);
  },
  withoutBackdrop(elements) {
    if (!sheet) return elements; // en infinito el bote cambia el fondo de verdad
    const covers = (el: SceneElement) => {
      if (el.type !== "area") return false;
      // El contorno de fuera: los huecos son lo dibujado encima
      const outer = Math.max(...el.rings.map(ringArea));
      return outer >= sheet.width * sheet.height * 0.98;
    };
    return elements.some(covers) ? elements.filter((el) => !covers(el)) : elements;
  },
  drawThumb(canvas, elements) {
    const area = sheet ? { x: 0, y: 0, ...sheet } : visibleBounds(elements);
    const ctx = fitThumb(canvas, area);
    if (ctx) drawScene(ctx, elements);
  },
});
