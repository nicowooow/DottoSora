// Línea, rectángulo, elipse y polígono: se arrastra de un punto a otro.
// Shift = línea a 45° / cuadrado / círculo.
import { rectFromPoints, snapAngle, snapSquare, type Point, type Rect } from "@dottosora/core";
import type { BezierNode } from "@dottosora/vector";
import type { Tool, ToolPointer, ToolStyle } from "../tool";
import { shapeStyle } from "./shape-style";
import { addElement, newId, type SceneDoc, type ShapeElement } from "./elements";

type ShapeKind = "line" | "rect" | "ellipse" | "polygon";

/**
 * Polígono o estrella dentro de un rectángulo. Se guarda como una curva de la
 * pluma: así se puede retocar con "Editar nodos".
 */
function polygonNodes(r: Rect, { sides, starDepth }: ToolStyle): BezierNode[] {
  const count = starDepth > 0 ? sides * 2 : sides;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2; // la primera punta, arriba
    const reach = starDepth > 0 && i % 2 === 1 ? 1 - starDepth : 1;
    return {
      point: {
        x: r.x + (r.width / 2) * (1 + Math.cos(angle) * reach),
        y: r.y + (r.height / 2) * (1 + Math.sin(angle) * reach),
      },
      in: null,
      out: null,
    };
  });
}

function buildShape(kind: ShapeKind, id: string, from: Point, to: Point, style: ToolStyle): ShapeElement {
  const base = { id, ...shapeStyle(style) };
  if (kind === "line") {
    return { ...base, type: "line", from, to, ...(style.arrow !== "none" && { arrow: style.arrow }) };
  }
  const r = rectFromPoints(from, to);
  if (kind === "rect") return { ...base, type: "rect", ...r, radius: style.radius };
  if (kind === "polygon") {
    return { ...base, type: "bezier", nodes: polygonNodes(r, style), closed: true };
  }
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
