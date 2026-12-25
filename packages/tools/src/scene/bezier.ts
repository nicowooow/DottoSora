// Pluma: clic = esquina · arrastrar = curva · clic en el primer punto = cerrar.
// Doble clic o Enter terminan sin cerrar. Esc descarta el trazado.
import { distance, type Point } from "@dottosora/core";
import type { BezierNode } from "@dottosora/vector";
import { drawHandle, drawLasso } from "../shared/overlay";
import type { Tool, ToolHost } from "../tool";
import { shapeStyle } from "./shape-style";
import { addElement, newId, type SceneDoc, type ShapeElement } from "./elements";

const DOUBLE_CLICK_MS = 350;

export function createBezierTool(): Tool<SceneDoc> {
  let nodes: BezierNode[] = [];
  let id = "";
  let dragging = false;
  let lastDown = 0; // para reconocer el doble clic

  const build = (list: BezierNode[], closed: boolean, host: ToolHost<SceneDoc>): ShapeElement => ({
    id,
    type: "bezier",
    nodes: list,
    closed,
    ...shapeStyle(host.style()),
  });

  const reset = () => {
    nodes = [];
    dragging = false;
  };

  const finish = (closed: boolean, host: ToolHost<SceneDoc>) => {
    if (nodes.length > 1) host.commit(addElement(host.doc(), build(nodes, closed, host)));
    else host.preview(null);
    reset();
  };

  return {
    cursor: "crosshair",
    down(e, host) {
      const now = performance.now();
      const last = nodes.at(-1);
      const doubleClick =
        last !== undefined &&
        now - lastDown < DOUBLE_CLICK_MS &&
        distance(e.point, last.point) < 6 / e.scale;
      lastDown = now;
      if (doubleClick) {
        // El 1er clic ya puso el último punto; con uno solo no hay nada que terminar
        if (nodes.length > 1) finish(false, host);
        return;
      }
      if (nodes.length === 0) id = newId();
      if (nodes.length > 1 && distance(e.point, nodes[0].point) < 10 / e.scale) {
        finish(true, host);
        return;
      }
      nodes = [...nodes, { point: e.point, in: null, out: null }];
      dragging = true;
      host.preview(addElement(host.doc(), build(nodes, false, host)));
    },
    move(e, host) {
      if (nodes.length === 0) return;
      if (dragging) {
        const last = nodes[nodes.length - 1];
        // Un clic con la mano temblando no debe crear una curva
        if (!last.out && distance(e.point, last.point) < 4 / e.scale) return;
        const opposite: Point = {
          x: last.point.x * 2 - e.point.x,
          y: last.point.y * 2 - e.point.y,
        };
        nodes = [...nodes.slice(0, -1), { ...last, in: opposite, out: e.point }];
        host.preview(addElement(host.doc(), build(nodes, false, host)));
      } else {
        // Vista previa hasta el cursor
        const next: BezierNode = { point: e.point, in: null, out: null };
        host.preview(addElement(host.doc(), build([...nodes, next], false, host)));
      }
    },
    up() {
      dragging = false;
    },
    key(key, host) {
      if (key !== "Enter" || nodes.length === 0) return false;
      finish(false, host);
      return true;
    },
    cancel(host) {
      const active = nodes.length > 0;
      reset();
      host.preview(null);
      return active;
    },
    // Cambiar de herramienta no debe perder lo dibujado
    leave: (host) => finish(false, host),
    drawOverlay(ctx, scale) {
      for (const n of nodes) drawHandle(ctx, scale, n.point);
      const last = nodes.at(-1);
      if (last?.in && last.out) {
        drawLasso(ctx, scale, [last.in, last.out]);
        drawHandle(ctx, scale, last.out);
      }
    },
  };
}
