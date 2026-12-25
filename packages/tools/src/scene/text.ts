// Texto: clic para escribir, o sobre un texto que ya existe para editarlo.
import type { Tool } from "../tool";
import {
  addElement, newId, removeElements, replaceElement, topElementAt,
  type SceneDoc, type TextElement,
} from "./elements";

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
        size: style.fontSize,
        font: style.font,
        bold: style.bold,
        italic: style.italic,
        color: style.color,
        opacity: style.opacity,
      };
      // Mientras se edita se esconde el original, para no verlo doble
      if (old) host.preview(removeElements(doc, new Set([old.id])));

      host.editText({
        at: { x: base.x, y: base.y },
        value: base.text,
        size: base.size,
        font: base.font ?? "VictorMono",
        bold: base.bold ?? false,
        italic: base.italic ?? false,
        color: base.color,
        done(text) {
          const now = host.doc();
          if (text === null || text === base.text) return host.preview(null);
          const next = { ...base, text };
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
