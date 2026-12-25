// Mano alzada: lápiz, bolígrafo, pincel, resaltador y la goma de Canvas.
// Son la MISMA herramienta: solo cambian sus ajustes (sceneSetups, en settings.ts).
import type { Point } from "@dottosora/core";
import type { Tool } from "../tool";
import { addElement, newId, type SceneDoc, type StrokeElement } from "./elements";

export function createFreehandTool({ erase = false } = {}): Tool<SceneDoc> {
  let stroke: StrokeElement | null = null;

  return {
    cursor: "crosshair",
    down(e, host) {
      const { color, size, opacity, thinning, smoothing, streamline } = host.style();
      stroke = {
        id: newId(),
        type: "stroke",
        points: [e.point],
        color,
        size,
        opacity,
        feel: { thinning, smoothing, streamline },
        ...(erase && { erase }),
      };
      host.preview(addElement(host.doc(), stroke));
    },
    move(e, host) {
      if (!stroke) return;
      const points: Point[] = [...stroke.points, e.point];
      stroke = { ...stroke, points };
      host.preview(addElement(host.doc(), stroke));
    },
    up(_, host) {
      if (stroke) host.commit(addElement(host.doc(), stroke));
      stroke = null;
    },
    cancel(host) {
      const active = stroke !== null;
      stroke = null;
      host.preview(null);
      return active;
    },
    leave(host) {
      stroke = null;
      host.preview(null);
    },
  };
}
