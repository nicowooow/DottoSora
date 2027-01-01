// Texto: clic para escribir, o sobre un texto que ya existe para editarlo.
import type { Tool } from "../tool";
import {
  addElement, newId, removeElements, replaceElement, TEXT_LINE_HEIGHT, topElementAt,
  type SceneDoc, type TextElement,
} from "./elements";
import { loadFormulas } from "./formula";
import { moveSpans } from "./text-spans";
import { textStyle } from "./text-style";

export function createTextTool(): Tool<SceneDoc> {
  return {
    cursor: "text",
    // En "up" y no en "down": al pulsar, el navegador quitaría el foco a la caja
    up(e, host) {
      const doc = host.doc();
      const hit = topElementAt(doc, e.point, 0);
      const old = hit?.type === "text" ? hit : null;
      const style = host.style();
      const base: TextElement = old ?? {
        id: newId(),
        type: "text",
        x: e.point.x,
        y: e.point.y,
        text: "",
        ...textStyle(style),
      };
      // Mientras se edita se esconde el original, para no verlo doble
      if (old) host.preview(removeElements(doc, new Set([old.id])));

      if (base.latex) void loadFormulas(); // mientras se escribe

      host.editText({
        at: { x: base.x, y: base.y },
        value: base.text,
        size: base.size,
        font: base.font ?? "VictorMono",
        bold: base.bold ?? false,
        italic: base.italic ?? false,
        latex: base.latex ?? false,
        maxWidth: base.maxWidth ?? null,
        align: base.align ?? "left",
        lineHeight: base.lineHeight ?? TEXT_LINE_HEIGHT,
        color: base.color,
        done(text) {
          const now = host.doc();
          if (text === null || text === base.text) return host.preview(null);
          const next = { ...base, text, spans: moveSpans(base.spans, base.text, text) };
          if (old) {
            // Dejarlo vacío = borrarlo
            host.commit(text.trim() ? replaceElement(now, next) : removeElements(now, new Set([old.id])));
          } else if (text.trim()) {
            host.commit(addElement(now, next));
          }
        },
      });
    },
  };
}
