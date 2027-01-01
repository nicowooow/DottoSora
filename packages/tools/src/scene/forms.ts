// Cambiar un trazo a mano por la forma que quería ser (círculo, flecha...).
// Qué formas podría ser lo dice recognizeForms, de @dottosora/vector.
import { boundsOf } from "@dottosora/core";
import { CLEAR_MATCH, formOutline, recognizeForms, type Form, type FormKind } from "@dottosora/vector";
import type { ToolHost } from "../tool";
import { outline, type SceneDoc, type SceneElement, type StrokeElement } from "./elements";

/**
 * "brush" = se redibuja con el mismo pincel, sin perder su textura (Canvas)
 * "shape" = pasa a ser una forma de verdad, con sus nodos (Vectorial)
 */
export type FormStyle = "brush" | "shape";

/** Más pequeño que esto (px de pantalla) suele ser una letra o un detalle */
const MIN_SIZE = 45;
/** Rayas sueltas se hacen muchas: solo se pregunta por las largas y rectas */
const MIN_LINE = 140;
const LINE_MATCH = 0.02;
/** Si se para a propósito para convertirlo, basta con que se parezca */
const HELD_MATCH = 0.1;

export function formsOf(el: SceneElement): Form[] {
  if (el.type === "stroke") return el.erase ? [] : recognizeForms(el.points);
  if (el.type === "rect" || el.type === "ellipse" || (el.type === "bezier" && el.closed)) {
    const points = outline(el);
    return recognizeForms([...points, points[0]]);
  }
  return [];
}

/** La forma que claramente es, o null si no está claro */
export function clearForm(forms: Form[], el: StrokeElement, scale: number, held: boolean): Form | null {
  const [best] = forms;
  const box = boundsOf(el.points);
  if (!best || !box) return null;
  const size = Math.hypot(box.width, box.height) * scale;
  if (held) return best.error < HELD_MATCH && size > MIN_SIZE / 2 ? best : null;
  if (best.kind === "line") return best.error < LINE_MATCH && size > MIN_LINE ? best : null;
  // Zigzags y polígonos raros: podría ser cualquier dibujo
  if (best.kind === "polyline" || best.kind === "polygon" || best.kind === "arc") return null;
  return best.error < CLEAR_MATCH && size > MIN_SIZE ? best : null;
}

/** El mismo elemento (id, color, grosor...) con la forma perfecta */
export function toForm(el: SceneElement, { geometry }: Form, style: FormStyle): SceneElement {
  if (el.type === "stroke") {
    if (style === "brush") {
      const pressures = el.points.flatMap((p) => p.pressure ?? []);
      const pressure = pressures.length
        ? pressures.reduce((sum, p) => sum + p, 0) / pressures.length
        : 0.5;
      return {
        ...el,
        points: formOutline(geometry, Math.max(1.5, el.size / 4)).map((p) => ({ ...p, pressure })),
        // Sin puntas finas ni suavizado: se abriría y se redondearían las esquinas
        feel: { ...el.feel, taper: 0, streamline: 0, smoothing: 0.1 },
      };
    }
    const { id, locked, hidden, group, color, size, opacity } = el;
    return {
      id, locked, hidden, group, opacity,
      fill: null, stroke: color, strokeWidth: size, round: true,
      ...geometry,
    };
  }
  if (el.type === "rect" || el.type === "ellipse" || el.type === "bezier") {
    const { id, locked, hidden, group, fill, stroke, strokeWidth, opacity, dash, round, gradient, shadow, glow } = el;
    return {
      id, locked, hidden, group, fill, stroke, strokeWidth, opacity, dash, round, gradient, shadow, glow,
      ...geometry,
    };
  }
  return el;
}

/**
 * Los trazos recién hechos (varios si hay simetría) y las formas por las que se
 * pueden cambiar. Se puede ir probando: siempre se parte del trazo original.
 */
export function createFormChoice(drawn: StrokeElement[], style: FormStyle) {
  const found = drawn.map(formsOf);
  const byId = new Map(drawn.map((el, i) => [el.id, { el, forms: found[i] }]));

  const convert = (kind: FormKind | null) => (el: SceneElement): SceneElement => {
    const original = byId.get(el.id);
    if (!original) return el;
    const form = kind && original.forms.find((f) => f.kind === kind);
    return form ? toForm(original.el, form, style) : original.el;
  };

  const choice = {
    forms: found[0] ?? [],
    convert: (kind: FormKind | null) => drawn.map(convert(kind)),
    /** Lo enseña en la barra. chosen: por la que ya se ha cambiado */
    offer(host: ToolHost<SceneDoc>, chosen: FormKind | null) {
      host.suggest({
        forms: choice.forms,
        chosen,
        choose: (kind) => choice.choose(host, kind),
      });
    },
    /** null = como se dibujó */
    choose(host: ToolHost<SceneDoc>, kind: FormKind | null) {
      const doc = host.doc();
      // Pudo borrarse, o estar en otra capa
      if (!doc.elements.some((el) => byId.has(el.id))) return host.suggest(null);
      host.commit({ ...doc, elements: doc.elements.map(convert(kind)) });
      choice.offer(host, kind);
    },
  };
  return choice;
}
