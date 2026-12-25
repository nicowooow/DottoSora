// @dottosora/tools — herramientas de dibujo y el editor que las ejecuta.
export type { FormSuggestion, TextRequest, Tool, ToolHost, ToolPointer, ToolStyle } from "./tool";
export {
  isSettingUsed,
  pixelSetups,
  sceneSetups,
  TEXT_FONTS,
  type ToolSettings,
  type ToolSetup,
} from "./settings";
export type { Clip, Clipboard } from "./clip";
export type { Align, Objects, ObjectsState } from "./scene/objects";
export type { Order } from "./scene/transform";
export type { Editor, EditorPointer, EditorOptions, View } from "./editor";

// Canvas y Vectorial
export { drawScene } from "./scene/draw";
export { loadImage, onImageLoad } from "./scene/images";
export { visibleBounds, type SceneLayer, type SceneLayers } from "./scene/layer-actions";
export { toHex, type PixelContent, type PixelLayer, type PixelLayers } from "./pixel/layer-actions";
export {
  drawLayers, newLayer,
  type BlendMode, type Layer, type LayerInfo, type Layers,
} from "./layers";
export { createPixelEditor, createSceneEditor, type LayeredOptions } from "./layered-editors";
export { strokeStyle } from "./scene/stroke-style";
export { sceneToSvg } from "./scene/svg";
export { elementBounds, translate, type SceneDoc, type SceneElement, type StrokeElement } from "./scene/elements";

// Pixel Art
export type { PixelCell, PixelObjects } from "./pixel/marks";
export { drawPixels } from "./pixel/draw";
export { cellsContent, paintCells, paintPixels, pixelBounds, type PixelDoc } from "./pixel/doc";
