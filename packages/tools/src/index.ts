// @dottosora/tools — herramientas de dibujo y el editor que las ejecuta.
export type { TextRequest, Tool, ToolHost, ToolPointer, ToolStyle } from "./tool";
export {
  pixelSetups,
  sceneSetups,
  TEXT_FONTS,
  type ToolSettings,
  type ToolSetup,
} from "./settings";
export { createObjects, type Align, type Objects, type ObjectsState, type Selection } from "./scene/objects";
export type { Order } from "./scene/transform";
export { createEditor, type Editor, type EditorOptions, type View } from "./editor";

// Canvas y Vectorial
export { createSceneTools } from "./scene/index";
export { drawScene } from "./scene/draw";
export { elementBounds, type SceneDoc, type SceneElement } from "./scene/elements";

// Pixel Art
export { createPixelTools } from "./pixel/index";
export { drawPixels } from "./pixel/draw";
export { pixelBounds, type PixelDoc } from "./pixel/doc";
