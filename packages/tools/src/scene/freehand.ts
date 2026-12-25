// Mano alzada: lápiz, bolígrafo, pincel, resaltador y la goma de Canvas.
// Son la MISMA herramienta: solo cambian sus ajustes (sceneSetups, en settings.ts).
import { createSpeedPressure } from "@dottosora/canvas";
import type { Point } from "@dottosora/core";
import type { Tool, ToolPointer } from "../tool";
import { addElement, newId, type SceneDoc, type StrokeElement } from "./elements";

export function createFreehandTool({ erase = false } = {}): Tool<SceneDoc> {
  let stroke: StrokeElement | null = null;
  let speedPressure: ReturnType<typeof createSpeedPressure> | null = null;

  /** Al ratón se le calcula con la velocidad en pantalla; el lápiz trae la suya */
  const withPressure = ({ point, screen, time }: ToolPointer): Point =>
    speedPressure
      ? { ...point, pressure: speedPressure(screen.x, screen.y, time, point.pressure) }
      : point;

  return {
    cursor: "crosshair",
    down(e, host) {
      const {
        color, size, opacity, grain, calligraphy,
        thinning, taper, smoothing, streamline,
      } = host.style();
      // Con grosor fijo no hace falta; con lápiz, solo para la caligrafía
      speedPressure =
        thinning > 0 && (e.point.pressure === undefined || calligraphy > 0)
          ? createSpeedPressure(e.screen.x, e.screen.y, e.time, calligraphy)
          : null;
      stroke = {
        id: newId(),
        type: "stroke",
        points: [withPressure(e)],
        color,
        size,
        opacity,
        feel: { thinning, taper, smoothing, streamline },
        ...(grain > 0 && { grain }),
        ...(erase && { erase }),
      };
      host.preview(addElement(host.doc(), stroke));
    },
    move(e, host) {
      if (!stroke) return;
      const points: Point[] = [...stroke.points, withPressure(e)];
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
