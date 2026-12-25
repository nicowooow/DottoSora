// Mano alzada: lápiz, bolígrafo, pincel, resaltador y la goma de Canvas.
// Son la MISMA herramienta: solo cambian sus ajustes (sceneSetups, en settings.ts).
// Shift = línea recta desde donde se empezó.
import { createSpeedPressure } from "@dottosora/canvas";
import type { Point, Size } from "@dottosora/core";
import type { Tool, ToolHost, ToolPointer } from "../tool";
import { newId, type SceneDoc, type StrokeElement } from "./elements";
import { strokeStyle } from "./stroke-style";

type Flip = (p: Point) => Point;

/**
 * Copias que pide la simetría (la primera es el trazo tal cual).
 * El eje es el centro de la hoja; en infinito, el origen del dibujo.
 */
function flipsOf(mirror: "none" | "x" | "y" | "both", sheet: Size | null): Flip[] {
  const width = sheet?.width ?? 0, height = sheet?.height ?? 0;
  const same: Flip = (p) => p;
  const x: Flip = (p) => ({ ...p, x: width - p.x });
  const y: Flip = (p) => ({ ...p, y: height - p.y });
  switch (mirror) {
    case "none":
      return [same];
    case "x":
      return [same, x];
    case "y":
      return [same, y];
    case "both":
      return [same, x, y, (p) => x(y(p))];
  }
}

/** sheet: tamaño de la hoja; null = infinita */
export function createFreehandTool(sheet: Size | null, { erase = false } = {}): Tool<SceneDoc> {
  let points: Point[] = [];
  /** Uno por copia. Sin puntos todavía: se los pone build */
  let strokes: { flip: Flip; base: Omit<StrokeElement, "points"> }[] = [];
  let speedPressure: ReturnType<typeof createSpeedPressure> | null = null;

  /** Al ratón se le calcula con la velocidad en pantalla; el lápiz trae la suya */
  const withPressure = ({ point, screen, time }: ToolPointer): Point =>
    speedPressure
      ? { ...point, pressure: speedPressure(screen.x, screen.y, time, point.pressure) }
      : point;

  const build = (host: ToolHost<SceneDoc>): SceneDoc => {
    const doc = host.doc();
    const drawn = strokes.map(({ flip, base }) => ({ ...base, points: points.map(flip) }));
    return { ...doc, elements: [...doc.elements, ...drawn] };
  };
  const reset = () => {
    points = [];
    strokes = [];
  };

  return {
    cursor: "crosshair",
    down(e, host) {
      const style = host.style();
      const { thinning, calligraphy, mirror } = style;
      // Con grosor fijo no hace falta; con lápiz, solo para la caligrafía
      speedPressure =
        thinning > 0 && (e.point.pressure === undefined || calligraphy > 0)
          ? createSpeedPressure(e.screen.x, e.screen.y, e.time, calligraphy)
          : null;
      points = [withPressure(e)];
      strokes = flipsOf(mirror, sheet).map((flip) => ({
        flip,
        base: { id: newId(), type: "stroke", ...strokeStyle(style), ...(erase && { erase }) },
      }));
      host.preview(build(host));
    },
    move(e, host) {
      if (points.length === 0) return;
      const point = withPressure(e);
      points = e.shift ? [points[0], point] : [...points, point];
      host.preview(build(host));
    },
    up(_, host) {
      if (points.length > 0) host.commit(build(host));
      reset();
    },
    cancel(host) {
      const active = points.length > 0;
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
