// @dottosora/vector — motor de dibujo vectorial.
export {
  type Shape,
  type BezierNode,
  type Gradient,
  shapeToSvgPath,
  arrowsToSvgPath,
  arrowSize,
  gradientLine,
  dashOf,
  drawShape,
} from "./shapes";
export {
  CLEAR_MATCH,
  formOutline,
  recognizeForms,
  type Form,
  type FormGeometry,
  type FormKind,
} from "./recognize";
