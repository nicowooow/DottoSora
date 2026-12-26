// @dottosora/core — lo común a todos los motores de dibujo.
// Todo lo que se exporta aquí se importa con: import { ... } from "@dottosora/core"
export type { Point, Color, Size, Rect } from "./types";
export { createHistory, type History } from "./history";
export {
  rectFromPoints,
  boundsOf,
  unionRects,
  growRect,
  inRect,
  rectsTouch,
  rotatePoint,
  inPolygon,
  distance,
  distanceToPolyline,
  snapSquare,
  snapAngle,
} from "./geometry";
export { getPainter, setPainter, onPainterChange, canvasOptions, type Painter } from "./painter";
