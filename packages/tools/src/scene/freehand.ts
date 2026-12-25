// Mano alzada: lápiz, bolígrafo, pincel, resaltador y la goma de Canvas.
// Son la MISMA herramienta: solo cambian sus ajustes (sceneSetups, en settings.ts).
// Shift = línea recta desde donde se empezó.
// Quedarse quieto al final = se convierte en la forma que parece (forms.ts).
import { createSpeedPressure } from "@dottosora/canvas";
import { distance, type Point, type Size } from "@dottosora/core";
import type { FormKind } from "@dottosora/vector";
import type { Tool, ToolHost, ToolPointer } from "../tool";
import { newId, type SceneDoc, type StrokeElement } from "./elements";
import { clearForm, createFormChoice, type FormStyle } from "./forms";
import { strokeStyle } from "./stroke-style";

/** Ms quieto, y px que puede temblar la mano mientras */
const HOLD_MS = 550;
const HOLD_MOVE = 4;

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
/** forms: cómo quedan las formas reconocidas; sin valor, no se reconocen */
export function createFreehandTool(
  sheet: Size | null,
  { erase = false, forms }: { erase?: boolean; forms?: FormStyle } = {},
): Tool<SceneDoc> {
  let points: Point[] = [];
  /** Uno por copia. Sin puntos todavía: se los pone build */
  let strokes: { flip: Flip; base: Omit<StrokeElement, "points"> }[] = [];
  let speedPressure: ReturnType<typeof createSpeedPressure> | null = null;

  /** Al ratón se le calcula con la velocidad en pantalla; el lápiz trae la suya */
  const withPressure = ({ point, screen, time }: ToolPointer): Point => {
    if (speedPressure) return { ...point, pressure: speedPressure(screen.x, screen.y, time) };
    if (point.pressure === undefined) return point;
    // 2 decimales bastan y el dibujo guardado ocupa menos
    return { ...point, pressure: Math.round(point.pressure * 100) / 100 };
  };

  /** Donde se paró el puntero, y la cuenta atrás para convertirlo */
  let still: Point | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let straight = false;
  /** Se convirtió al quedarse quieto: ya no se añaden puntos */
  let held: FormKind | null = null;
  /** Hay una sugerencia en pantalla */
  let offered = false;

  const drawn = (): StrokeElement[] =>
    strokes.map(({ flip, base }) => ({ ...base, points: points.map(flip) }));
  const withElements = (host: ToolHost<SceneDoc>, elements: SceneDoc["elements"]): SceneDoc => {
    const doc = host.doc();
    const spares = erase ? doc.elements.filter((el) => el.locked).map((el) => el.id) : [];
    const added = spares.length > 0
      ? elements.map((el) => (el.type === "stroke" ? { ...el, spares } : el))
      : elements;
    return { ...doc, elements: [...doc.elements, ...added] };
  };
  const build = (host: ToolHost<SceneDoc>) => withElements(host, drawn());
  const reset = () => {
    points = [];
    strokes = [];
    still = held = null;
    clearTimeout(timer);
  };
  const dismiss = (host: ToolHost<SceneDoc>) => {
    if (offered) host.suggest(null);
    offered = false;
  };

  const convertHeld = (host: ToolHost<SceneDoc>, scale: number) => {
    if (!forms || straight || points.length < 2) return;
    const elements = drawn();
    const choice = createFormChoice(elements, forms);
    held = clearForm(choice.forms, elements[0], scale, true)?.kind ?? null;
    if (held) host.preview(withElements(host, choice.convert(held)));
  };

  return {
    cursor: "crosshair",
    down(e, host) {
      dismiss(host);
      straight = false;
      const active = host.style();
      const pen = e.point.pressure !== undefined && active.widthBy === "pressure";
      const style = pen
        ? { ...active, thinning: Math.max(active.thinning, active.pressure) }
        : active;
      const { thinning, calligraphy, mirror } = style;
      // Con grosor fijo no hace falta; si manda lo que se aprieta, tampoco
      speedPressure =
        thinning > 0 && !pen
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
      if (points.length === 0 || held) return;
      if (forms && host.style().forms !== "off" && (!still || distance(still, e.screen) > HOLD_MOVE)) {
        still = e.screen;
        clearTimeout(timer);
        timer = setTimeout(() => convertHeld(host, e.scale), HOLD_MS);
      }
      straight = e.shift;
      const point = withPressure(e);
      points = e.shift ? [points[0], point] : [...points, point];
      host.preview(build(host));
    },
    up(e, host) {
      if (points.length === 0) return;
      const elements = drawn();
      // Primero a mano y luego la forma: deshacer devuelve lo que se dibujó
      host.commit(withElements(host, elements));
      const mode = host.style().forms;
      if (forms && mode !== "off" && !straight) {
        const choice = createFormChoice(elements, forms);
        const kind = held ?? clearForm(choice.forms, elements[0], e.scale, false)?.kind;
        if (kind) {
          offered = true;
          choice.offer(host, null);
          if (held || mode === "always") choice.choose(host, kind);
        }
      }
      reset();
    },
    cancel(host) {
      const active = points.length > 0 || offered;
      reset();
      dismiss(host);
      host.preview(null);
      return active;
    },
    leave(host) {
      reset();
      dismiss(host);
      host.preview(null);
    },
  };
}
