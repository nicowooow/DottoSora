// Un editor de cada tipo con todo unido: capas, herramientas y selección.
import type { Color, Size } from "@dottosora/core";
import { createEditor, type DocEditor, type EditorOptions } from "./editor";
import {
  createLayers, createLayerView, drawLayers, whyBlocked,
  type ActiveLayer, type LayeredDoc,
} from "./layers";
import { cellAt } from "./pixel/doc";
import { createPixelTools } from "./pixel/index";
import {
  cellInLayers, pixelLayerActions, pixelLens, type PixelContent,
} from "./pixel/layer-actions";
import { createMarks, createPixelObjects } from "./pixel/marks";
import { drawScene } from "./scene/draw";
import { elementColor, topElementAt, type SceneDoc, type SceneElement } from "./scene/elements";
import { createSceneTools } from "./scene/index";
import { elementInLayers, sceneLayerActions } from "./scene/layer-actions";
import { createObjects, type Selection } from "./scene/objects";
import type { Seen } from "./scene/region";
import { createEyedropperTool } from "./shared/eyedropper";
import type { Tool, ToolPointer } from "./tool";

export type LayeredOptions<Content> = Omit<
  EditorOptions<LayeredDoc<Content>>,
  "tools" | "prepare" | "onBlocked"
> & {
  /** Tamaño de la hoja (en Pixel Art, en celdas); null = infinita */
  sheet: Size | null;
  /** Por qué no se puede dibujar */
  onBlocked: (reason: string) => void;
};

/** No cambian el dibujo: valen con cualquier capa */
const READ_ONLY = ["hand", "eyedropper"];

const mapTools = <A, B>(tools: Record<string, Tool<A>>, fn: (tool: Tool<A>) => Tool<B>) =>
  Object.fromEntries(Object.entries(tools).map(([id, tool]) => [id, fn(tool)]));

/** Canvas y Vectorial. eraser: "stroke" borra a trozos · "element" borra enteros */
export function createSceneEditor(
  { sheet, ...options }: LayeredOptions<SceneElement[]>,
  eraser: "stroke" | "element",
) {
  const active: ActiveLayer = { id: null };
  const selection: Selection = { ids: new Set() };
  const layerView = createLayerView<SceneElement[], SceneDoc>(active, {
    view: (elements, background) => ({ elements, background }),
    content: (view) => view.elements,
  });

  /** Todas las capas, para el bote de pintura */
  const seen = (): Seen => {
    const { layers } = editor.doc();
    return {
      elements: layers.filter((l) => l.visible).flatMap((l) => l.content),
      draw: (ctx) => drawLayers(ctx, layers, drawScene),
    };
  };

  /** Pulsar algo de otra capa la activa: no hay que ir a buscarla al panel */
  const followClick = (toolId: string, e: ToolPointer) => {
    if (toolId !== "select" && toolId !== "nodes") return;
    const doc = editor.doc();
    const near = 6 / e.scale;
    if (selection.ids.size > 0 && !e.shift) {
      const bounds = objects.state().bounds;
      const margin = 32 / e.scale; // sus tiradores quedan por fuera
      if (
        bounds &&
        e.point.x > bounds.x - margin && e.point.x < bounds.x + bounds.width + margin &&
        e.point.y > bounds.y - margin && e.point.y < bounds.y + bounds.height + margin
      ) return;
    }
    if (e.shift || topElementAt(layerView.pick(doc), e.point, near, { locked: true })) return;
    const hit = elementInLayers(doc, e.point, near, { inside: false, locked: false });
    if (hit) layers.select(hit.layer.id);
  };

  const editor: DocEditor<LayeredDoc<SceneElement[]>> = createEditor<LayeredDoc<SceneElement[]>>({
    ...options,
    tools: {
      ...mapTools(createSceneTools(eraser, sheet, selection, seen), layerView.tool),
      eyedropper: createEyedropperTool((doc, point, scale) => {
        const hit = elementInLayers(doc, point, 4 / scale, { inside: false, locked: true });
        return hit ? elementColor(hit.element) : doc.background;
      }),
    },
    prepare(toolId, e) {
      if (READ_ONLY.includes(toolId)) return null;
      followClick(toolId, e);
      return whyBlocked(editor.doc(), active);
    },
  });
  const layers = createLayers(editor, active, sceneLayerActions(sheet));
  const canEdit = () => {
    const reason = whyBlocked(editor.doc(), active);
    if (reason) options.onBlocked(reason);
    return reason === null;
  };
  const objects = createObjects(
    layerView.editor(editor, canEdit),
    selection,
    sheet,
    eraser === "stroke" ? "brush" : "shape",
  );
  return { editor, layers, objects };
}

export function createPixelEditor(
  { sheet, ...options }: LayeredOptions<PixelContent>,
  limit: (color: Color) => Color,
) {
  const active: ActiveLayer = { id: null };
  const marks = createMarks();
  const layerView = createLayerView(active, pixelLens(sheet === null));
  const editor: DocEditor<LayeredDoc<PixelContent>> = createEditor<LayeredDoc<PixelContent>>({
    ...options,
    tools: {
      ...mapTools(createPixelTools(marks, limit), layerView.tool),
      eyedropper: createEyedropperTool(
        (doc, point) => cellInLayers(doc, cellAt(point)) ?? doc.background,
      ),
    },
    prepare: (toolId) =>
      READ_ONLY.includes(toolId) ? null : whyBlocked(editor.doc(), active),
  });
  const layers = createLayers(editor, active, pixelLayerActions(sheet, limit));
  const canEdit = () => {
    const reason = whyBlocked(editor.doc(), active);
    if (reason) options.onBlocked(reason);
    return reason === null;
  };
  const pixels = createPixelObjects(layerView.editor(editor, canEdit), marks, limit);
  return { editor, layers, pixels };
}
