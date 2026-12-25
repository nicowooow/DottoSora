// Lo que se acaba de escribir a mano: qué trazos son y cómo cambiarlos por un
// texto. Qué pone lo dice quien lo use (la app de escritorio).
import { boundsOf, type Rect } from "@dottosora/core";
import type { DocEditor } from "../editor";
import type { ToolStyle } from "../tool";
import {
  elementBounds, newId, TEXT_LINE_HEIGHT,
  type SceneDoc, type SceneElement, type StrokeElement, type TextElement,
} from "./elements";

/** Sin dibujar este rato, ya se terminó la palabra */
const PAUSE_MS = 900;
/** Px de pantalla: un trazo más alto es un dibujo, no una letra */
const MAX_LETTER = 260;
const MAX_STROKES = 150;

const isWriting = (el: SceneElement | undefined): el is StrokeElement =>
  el?.type === "stroke" && !el.erase && !el.hidden && !el.locked;

const join = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return {
    x, y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};
/** Hueco entre los dos rectángulos; 0 = se tocan */
const gapOf = (a: Rect, b: Rect) =>
  Math.max(
    0,
    a.x - b.x - b.width, b.x - a.x - a.width,
    a.y - b.y - b.height, b.y - a.y - a.height,
  );

/** Los últimos trazos seguidos que están juntos, en el orden en que se hicieron */
function lastWriting({ elements }: SceneDoc, scale: number): StrokeElement[] {
  const found: StrokeElement[] = [];
  let area: Rect | null = null;
  /** Alto de la letra más alta */
  let letter = 0;
  for (let i = elements.length - 1; i >= 0 && found.length < MAX_STROKES; i--) {
    const el = elements[i];
    const box = isWriting(el) && boundsOf(el.points);
    if (!isWriting(el) || !box || box.height * scale > MAX_LETTER) break;
    if (area && gapOf(area, box) > Math.max(letter, box.height, 20 / scale) * 1.3) break;
    area = area ? join(area, box) : box;
    letter = Math.max(letter, box.height);
    found.unshift(el);
  }
  return found;
}

type TextLook = Pick<ToolStyle, "font" | "bold" | "italic">;

/** Los trazos fuera y el texto en su sitio. Un solo paso de deshacer */
export function writingToText(
  doc: SceneDoc,
  strokes: StrokeElement[],
  text: string,
  { font, bold, italic }: TextLook,
): SceneDoc {
  const ids = new Set(strokes.map((el) => el.id));
  const area = boundsOf(strokes.flatMap((el) => el.points));
  const last = doc.elements.findLastIndex((el) => ids.has(el.id));
  if (!area || last < 0) return doc;
  const base: TextElement = {
    id: newId(), type: "text", x: area.x, y: area.y, text,
    color: strokes[0].color, opacity: strokes[0].opacity, font, bold, italic,
    size: Math.max(12, area.height / text.split("\n").length / TEXT_LINE_HEIGHT),
  };
  // La letra suelta se escribe más ancha: que no se salga mucho de donde estaba
  const wide = elementBounds(base).width / Math.max(area.width, 1);
  const size = Math.round(Math.max(12, wide > 1.3 ? (base.size / wide) * 1.3 : base.size));
  return {
    ...doc,
    elements: doc.elements.flatMap((el, i) =>
      i === last ? [{ ...base, size }] : ids.has(el.id) ? [] : [el],
    ),
  };
}

/**
 * Avisa al parar de escribir, con los trazos; y con null en cuanto el dibujo
 * cambia. Devuelve cómo dejar de mirar.
 */
export function watchWriting(
  editor: DocEditor<SceneDoc>,
  onWriting: (strokes: StrokeElement[] | null) => void,
): () => void {
  let doc = editor.doc();
  /** Los que ya estaban, o volvieron al deshacer: no se acaban de escribir */
  const seen = new Set(doc.elements.map((el) => el.id));
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting = false;

  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      waiting = false;
      const strokes = lastWriting(editor.doc(), editor.view().scale);
      if (strokes.length > 0) onWriting(strokes);
    }, PAUSE_MS);
  };
  const stop = editor.subscribe(() => {
    const next = editor.doc();
    if (next !== doc) {
      doc = next;
      onWriting(null);
      const last = doc.elements.at(-1);
      waiting = isWriting(last) && !seen.has(last.id);
      for (const el of doc.elements) seen.add(el.id);
      if (!waiting) clearTimeout(timer);
    }
    // También mientras se hace el trazo siguiente
    if (waiting) wait();
  });
  return () => {
    clearTimeout(timer);
    stop();
  };
}
