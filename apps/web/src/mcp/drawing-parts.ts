// Encontrar las capas y los elementos que pide la IA en el dibujo abierto.
import { unionRects, type Rect } from "@dottosora/core";
import { elementBounds, newLayer, type SceneElement } from "@dottosora/tools";
import { getDrawing, ToolError } from "./app";
import type { Drawing } from "./describe";
import { round } from "./tool";
import { list, num, type Args } from "./values";

/** La capa pedida; null = hay que crearla */
export function findLayer({ layers }: Drawing, name: unknown) {
  const { layers: all, activeId } = layers.state();
  if (name == null) return all.find((l) => l.id === activeId)!;
  return all.find((l) => l.name === name || l.id === name) ?? null;
}

export function editable<L extends { name: string; locked: boolean }>(layer: L): L {
  if (layer.locked) throw new ToolError(`La capa «${layer.name}» está bloqueada: la bloqueó la persona.`);
  return layer;
}

export function needsLayer(drawing: Drawing, name: unknown) {
  const layer = findLayer(drawing, name);
  if (!layer) throw new ToolError(`No hay ninguna capa «${String(name)}».`);
  return layer;
}

export async function sceneDrawing(args: Args) {
  const drawing = await getDrawing(args.drawingId);
  if (drawing.project.mode === "pixel-art") {
    throw new ToolError("Este dibujo es de Pixel Art: usa draw_pixels.");
  }
  return drawing;
}

export const elementsOf = ({ layers }: Drawing) =>
  layers.contents() as { id: string; name: string; locked: boolean; content: SceneElement[] }[];

/** Encima de lo que hay en la capa pedida, o en una nueva */
export function addElements(drawing: Drawing, name: unknown, elements: SceneElement[]) {
  const layer = findLayer(drawing, name);
  if (layer) {
    drawing.layers.edit(editable(layer).id, (content) => [...(content as SceneElement[]), ...elements]);
    return { layer: layer.name, elements };
  }
  drawing.layers.addFrom([newLayer(String(name), elements)]);
  // Al entrar en el dibujo cambian de id
  const added = elementsOf(drawing).at(-1)!;
  return { layer: added.name, elements: added.content };
}

const isAsked = (el: SceneElement, ids: Set<unknown>) =>
  ids.has(el.id) || (el.group !== undefined && ids.has(el.group));

/** Los de «ids». El id de un grupo vale por todos los suyos */
export function byIds(elements: SceneElement[], args: Args): SceneElement[] {
  const ids = new Set(list(args, "ids", 2000));
  const found = elements.filter((el) => isAsked(el, ids));
  const known = new Set(found.flatMap((el) => [el.id, el.group]));
  const missing = [...ids].filter((id) => !known.has(id as string));
  if (missing.length > 0) throw new ToolError(`No existen estos ids: ${missing.join(", ")}. Mira list_elements.`);
  return found;
}

/** Los que se piden, si se pueden cambiar */
export function wanted(drawing: Drawing, args: Args): SceneElement[] {
  const layers = elementsOf(drawing);
  const found = byIds(layers.flatMap((l) => l.content), args);
  const ids = new Set(found.map((el) => el.id));
  for (const layer of layers) if (layer.content.some((el) => ids.has(el.id))) editable(layer);
  const locked = found.find((el) => el.locked);
  if (locked) throw new ToolError(`El elemento ${locked.id} está bloqueado: lo bloqueó la persona.`);
  return found;
}

/** [x, y, ancho, alto] de lo que ocupan todos juntos */
export function boxOf(...elements: SceneElement[]) {
  const { x, y, width, height } = unionRects(elements.map(elementBounds))!;
  return [x, y, width, height].map(round);
}

/** La caja de cada uno. Los de un grupo que cumpla `together` salen en una sola, con el id del grupo */
export function boxes(elements: SceneElement[], together: (group: string) => boolean) {
  const units = new Map<string, SceneElement[]>();
  for (const el of elements) {
    const key = el.group && together(el.group) ? el.group : el.id;
    const unit = units.get(key);
    if (unit) unit.push(el);
    else units.set(key, [el]);
  }
  return [...units].map(([id, unit]) => ({ id, box: boxOf(...unit) }));
}

/** [x, y, ancho, alto] */
export function readRect(args: Args, name: string): Rect | null {
  if (args[name] == null) return null;
  const values = list(args, name, 4);
  if (values.length < 4) throw new ToolError(`«${name}» es [x, y, ancho, alto].`);
  const [x, y, width, height] = values;
  const side = { [`${name}: ancho`]: width, [`${name}: alto`]: height };
  return {
    x: num({ [`${name}: x`]: x }, `${name}: x`),
    y: num({ [`${name}: y`]: y }, `${name}: y`),
    width: num(side, `${name}: ancho`, 0.01),
    height: num(side, `${name}: alto`, 0.01),
  };
}
