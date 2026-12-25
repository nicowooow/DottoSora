// @dottosora/canvas — motor de dibujo a mano alzada.
export {
  type Stroke,
  type StrokeFeel,
  defaultStrokeOptions,
  drawStroke,
  outlineToSvgPath,
} from "./stroke";
export { fillGaps } from "./center-line";
export { strokeLayers, type BrushType, type StrokeLayer } from "./brushes";
export {
  hasTip, onTipsChange, registerTip, removeTip, stampedImage, tipCells,
  type StampBrush,
} from "./tips";
export { readAbr, readPsd, type TipImage } from "./read-abr";
export { createSpeedPressure } from "./speed-pressure";
