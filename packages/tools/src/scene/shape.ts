// Línea, rectángulo y elipse: se arrastra de un punto a otro.
// Shift = línea a 45° / cuadrado / círculo.
import { rectFromPoints, snapAngle, snapSquare, type Point } from "@dottosora/core";
import type { Tool, ToolPointer, ToolStyle } from "../tool";
import { shapeStyle } from "./shape-style";
import { addElement, newId, type SceneDoc, type ShapeElement } from "./elements";

type ShapeKind = "line" | "rect" | "ellipse";

function buildShape(kind: ShapeKind, id: string, from: Point, to: Point, style: ToolStyle): ShapeElement {
  const base = { id, ...shapeStyle(style) };
  if (kind === "line") return { ...base, type: "line", from, to };
  const r = rectFromPoints(from, to);
  if (kind === "rect") return { ...base, type: "rect", ...r, radius: style.radius };
  return {
    ...base,
    type: "ellipse",
    cx: r.x + r.width / 2,
    cy: r.y + r.height / 2,
    rx: r.width / 2,
    ry: r.height / 2,
  };
}

export function createShapeTool(kind: ShapeKind): Tool<SceneDoc> {
  let from: Point | null = null;
  let shape: ShapeElement | null = null;

  const end = (e: ToolPointer, start: Point) =>
    !e.shift ? e.point : kind === "line" ? snapAngle(start, e.point) : snapSquare(start, e.point);

  const reset = () => {
    from = null;
    shape = null;
  };

  return {
    cursor: "crosshair",
    down(e) {
      from = e.point;
    },
    move(e, host) {
      if (!from) return;
      shape = buildShape(kind, shape?.id ?? newId(), from, end(e, from), host.style());
      host.preview(addElement(host.doc(), shape));
    },
    up(_, host) {
      // Un clic sin arrastrar no crea una forma invisible
      if (shape) host.commit(addElement(host.doc(), shape));
      reset();
    },
    cancel(host) {
      const active = from !== null;
      reset();
      host.preview(null);
      return active;
    },
    leave(host) {
      reset();
      host.preview(null);
    },
  };
}
