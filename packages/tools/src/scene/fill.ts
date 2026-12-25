// Bote de pintura: rellena la forma pulsada, recolorea el trazo o texto,
// o cambia el fondo si no hay nada debajo.
import type { Tool } from "../tool";
import { paintElement, replaceElement, topElementAt, type SceneDoc } from "./elements";

export function createFillTool(): Tool<SceneDoc> {
  return {
    cursor: "crosshair",
    down(e, host) {
      const doc = host.doc();
      const { color, fillTarget } = host.style();
      const hit = topElementAt(doc, e.point, 4 / e.scale);
      if (hit) host.commit(replaceElement(doc, paintElement(hit, color, fillTarget)));
      else if (doc.background !== color) host.commit({ ...doc, background: color });
    },
  };
}
