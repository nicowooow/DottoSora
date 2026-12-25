// Editar nodos: clic en una forma para ver sus puntos y arrastrarlos.
//   doble clic en la línea = añadir un nodo · en un nodo = esquina ↔ curva
//   Supr = quitar el nodo elegido
// Con doble clic, un rectángulo, una elipse o una línea pasan a ser curva.
import { distance, type Point } from "@dottosora/core";
import { drawHandle, drawLasso } from "../shared/overlay";
import type { Tool, ToolHost } from "../tool";
import { replaceElement, topElementAt, type SceneDoc, type SceneElement } from "./elements";
import { addNode, removeNode, toCurve, toggleSmooth } from "./curve";
import { handlesOf, type Handle } from "./handles";

const DOUBLE_CLICK_MS = 350;

export function createNodesTool(): Tool<SceneDoc> {
  let selected: string | null = null;
  let node: number | null = null; // el nodo elegido, para borrarlo
  let lastDown = { time: 0, x: 0, y: 0 }; // para reconocer el doble clic
  /** 2º clic, sin soltar todavía: si se mueve es un arrastre, no un doble clic */
  let doubled: Point | null = null;
  let drag: Handle | null = null;
  let edited: SceneElement | null = null; // versión mientras se arrastra

  const current = (host: ToolHost<SceneDoc>) =>
    edited ?? host.doc().elements.find((e) => e.id === selected) ?? null;

  const reset = () => {
    selected = null;
    node = null;
    drag = null;
    edited = null;
  };

  return {
    cursor: "default",
    down(e, host) {
      const el = current(host);
      const near = 10 / e.scale;
      const again =
        performance.now() - lastDown.time < DOUBLE_CLICK_MS && distance(e.screen, lastDown) < 6;
      lastDown = { time: again ? 0 : performance.now(), x: e.screen.x, y: e.screen.y };
      drag = (el && handlesOf(el, host.style().symmetric).findLast((h) => distance(h.point, e.point) < near)) ?? null;
      doubled = again && el ? e.point : null;
      node = drag?.node ?? null;
      if (!drag && !doubled) selected = topElementAt(host.doc(), e.point, 6 / e.scale)?.id ?? null;
      host.redraw();
    },
    move(e, host) {
      if (!drag) return;
      if (doubled && distance(e.point, doubled) < 3 / e.scale) return; // la mano tiembla
      edited = drag.move({ x: e.point.x, y: e.point.y });
      host.preview(replaceElement(host.doc(), edited));
    },
    up(e, host) {
      const el = current(host);
      if (edited) host.commit(replaceElement(host.doc(), edited));
      else if (doubled && el) {
        const curve = el.type === "bezier" ? el : toCurve(el);
        const next =
          curve && el.type === "bezier" && drag?.node !== undefined
            ? toggleSmooth(curve, drag.node)
            : curve && addNode(curve, doubled, 10 / e.scale);
        node = null;
        if (next) host.commit(replaceElement(host.doc(), next));
      }
      doubled = null;
      drag = null;
      edited = null;
    },
    key(key, host) {
      if ((key !== "Delete" && key !== "Backspace") || node === null) return false;
      const el = current(host);
      const next = el?.type === "bezier" ? removeNode(el, node) : null;
      if (!next) return false;
      node = null;
      host.commit(replaceElement(host.doc(), next));
      return true;
    },
    cancel(host) {
      const active = selected !== null;
      // A medio arrastrar: el punto vuelve a su sitio y la forma sigue elegida
      if (!drag) selected = null;
      node = null;
      drag = null;
      edited = null;
      host.preview(null);
      return active;
    },
    leave(host) {
      reset();
      host.preview(null);
    },
    drawOverlay(ctx, scale, host) {
      const el = current(host);
      if (!el) return;
      const handles = handlesOf(el);
      for (const h of handles) if (h.anchor) drawLasso(ctx, scale, [h.anchor, h.point]);
      for (const h of handles) {
        drawHandle(ctx, scale, h.point, h.node !== undefined && h.node === node);
      }
    },
  };
}
