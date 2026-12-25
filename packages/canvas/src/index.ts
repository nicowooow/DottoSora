// @dottosora/canvas — motor de dibujo a mano alzada.
export {
  type Stroke,
  type StrokeFeel,
  defaultStrokeOptions,
  drawStroke,
  outlineToSvgPath,
} from "./stroke";
export { strokeLayers, type BrushType, type StrokeLayer } from "./brushes";
export { createSpeedPressure } from "./speed-pressure";
