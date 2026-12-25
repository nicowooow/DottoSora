// Editar nodos: clic en una forma para ver sus puntos y arrastrarlos.
import { distance } from "@dottosora/core";
import { drawHandle, drawLasso } from "../shared/overlay";
import type { Tool, ToolHost } from "../tool";
import { replaceElement, topElementAt, type SceneDoc, type SceneElement } from "./elements";
import { handlesOf, type Handle } from "./handles";

export function createNodesTool(): Tool<SceneDoc> {
  let selected: string | null = null;
  let drag: Handle | null = null;
  let edited: SceneElement | null = null; // versión mientras se arrastra

  const current = (host: ToolHost<SceneDoc>) =>
    edited ?? host.doc().elements.find((e) => e.id === selected) ?? null;

  const reset = () => {
    selected = null;
    drag = null;
    edited = null;
  };

  return {
    cursor: "default",
    down(e, host) {
      const el = current(host);
      const near = 10 / e.scale;
      drag = (el && handlesOf(el, host.style().symmetric).findLast((h) => distance(h.point, e.point) < near)) ?? null;
      if (!drag) selected = topElementAt(host.doc(), e.point, 6 / e.scale)?.id ?? null;
      host.redraw();
    },
    move(e, host) {
      if (!drag) return;
      edited = drag.move({ x: e.point.x, y: e.point.y });
      host.preview(replaceElement(host.doc(), edited));
    },
    up(_, host) {
      if (edited) host.commit(replaceElement(host.doc(), edited));
      drag = null;
      edited = null;
    },
    cancel(host) {
      const active = selected !== null;
      // A medio arrastrar: el punto vuelve a su sitio y la forma sigue elegida
      if (!drag) selected = null;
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
      for (const h of handles) drawHandle(ctx, scale, h.point);
    },
  };
}
