// Lo que el panel de Seleccionar puede ver y hacer con los elementos elegidos.
import { unionRects, type Rect, type Size } from "@dottosora/core";
import type { DocEditor } from "../editor";
import type { ToolSettings } from "../settings";
import type { ToolStyle } from "../tool";
import { styleKeys, styleOf, withStyle } from "./element-style";
import {
  elementBounds, newId, removeElements, translate,
  type SceneDoc, type SceneElement,
} from "./elements";
import { reorder, rotateElement, scaleElement, type Order } from "./transform";

/** Los elegidos. La comparten Seleccionar, Lazo y el panel */
export type Selection = { ids: ReadonlySet<string> };

export type ObjectsState = {
  elements: SceneElement[];
  /** Rectángulo que los contiene; null = nada elegido */
  bounds: Rect | null;
  /** Alguno está bloqueado */
  locked: boolean;
  /** Elementos ocultos en todo el dibujo */
  hidden: number;
  /** Ajustes que tienen todos los elegidos */
  keys: (keyof ToolSettings)[];
  style: ToolStyle | null;
};

export type Align = "left" | "center" | "right" | "top" | "middle" | "bottom";

export type Objects = ReturnType<typeof createObjects>;

export function createObjects(
  editor: DocEditor<SceneDoc>,
  selection: Selection,
  sheet: Size | null,
) {
  let cache: { doc: SceneDoc; ids: ReadonlySet<string>; state: ObjectsState } | null = null;

  const state = (): ObjectsState => {
    const doc = editor.shown();
    const { ids } = selection;
    // El mismo objeto mientras no cambie nada: React lo compara
    if (cache?.doc === doc && cache.ids === ids) return cache.state;
    const elements = doc.elements.filter((el) => ids.has(el.id));
    const [first] = elements;
    cache = {
      doc,
      ids,
      state: {
        elements,
        bounds: unionRects(elements.map(elementBounds)),
        locked: elements.some((el) => el.locked),
        hidden: doc.elements.filter((el) => el.hidden).length,
        keys: first
          ? styleKeys(first).filter((key) => elements.every((el) => styleKeys(el).includes(key)))
          : [],
        style: first ? styleOf(first) : null,
      },
    };
    return cache.state;
  };

  /**
   * Cambia los elegidos. group = cambios seguidos del mismo control (arrastrar
   * un deslizador) cuentan como un solo paso de deshacer.
   */
  const change = (
    fn: (el: SceneElement) => SceneElement,
    { group, locked = false }: { group?: string; locked?: boolean } = {},
  ) => {
    const doc = editor.doc();
    const { ids } = selection;
    // Bloqueado = no se toca (salvo para desbloquearlo)
    const target = (el: SceneElement) => ids.has(el.id) && (locked || !el.locked);
    if (!doc.elements.some(target)) return;
    editor.commit(
      { ...doc, elements: doc.elements.map((el) => (target(el) ? fn(el) : el)) },
      group,
    );
  };

  const select = (ids: Iterable<string>) => {
    selection.ids = new Set(ids);
    editor.redraw();
  };

  return {
    state,

    moveTo(axis: "x" | "y", value: number) {
      const { bounds } = state();
      if (!bounds) return;
      const by = value - bounds[axis];
      change((el) => translate(el, axis === "x" ? by : 0, axis === "y" ? by : 0));
    },

    resize(side: "width" | "height", value: number, keepRatio: boolean) {
      const { bounds } = state();
      // Una línea recta mide 0 de alto: no hay nada que escalar en ese lado
      if (!bounds || bounds[side] === 0 || value <= 0) return;
      const factor = value / bounds[side];
      const sx = keepRatio || side === "width" ? factor : 1;
      const sy = keepRatio || side === "height" ? factor : 1;
      change((el) => scaleElement(el, bounds, sx, sy));
    },

    rotate(degrees: number) {
      const { bounds } = state();
      if (!bounds) return;
      const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      change((el) => rotateElement(el, center, degrees));
    },

    flip(axis: "x" | "y") {
      const { bounds } = state();
      if (!bounds) return;
      const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      change((el) => scaleElement(el, center, axis === "x" ? -1 : 1, axis === "y" ? -1 : 1));
    },

    setStyle(next: Partial<ToolStyle>) {
      change((el) => withStyle(el, next), { group: Object.keys(next).join() });
    },

    setLocked(locked: boolean) {
      change((el) => ({ ...el, locked }), { locked: true });
    },

    hide() {
      change((el) => ({ ...el, hidden: true }), { locked: true });
      select([]);
    },

    /** Vuelve a mostrar todo lo oculto y lo deja elegido */
    showAll() {
      const doc = editor.doc();
      const ids = doc.elements.filter((el) => el.hidden).map((el) => el.id);
      editor.commit({
        ...doc,
        elements: doc.elements.map((el) => (el.hidden ? { ...el, hidden: false } : el)),
      });
      select(ids);
    },

    order(order: Order) {
      editor.commit(reorder(editor.doc(), selection.ids, order));
    },

    /** Uno solo se alinea con la hoja; varios, entre ellos. false = no hay con qué */
    canAlign: () => state().elements.length > 1 || sheet !== null,

    align(to: Align) {
      const { bounds, elements } = state();
      const area = elements.length > 1 ? bounds : sheet && { x: 0, y: 0, ...sheet };
      if (!area) return;
      change((el) => {
        const b = elementBounds(el);
        switch (to) {
          case "left": return translate(el, area.x - b.x, 0);
          case "center": return translate(el, area.x + area.width / 2 - b.x - b.width / 2, 0);
          case "right": return translate(el, area.x + area.width - b.x - b.width, 0);
          case "top": return translate(el, 0, area.y - b.y);
          case "middle": return translate(el, 0, area.y + area.height / 2 - b.y - b.height / 2);
          case "bottom": return translate(el, 0, area.y + area.height - b.y - b.height);
        }
      });
    },

    duplicate() {
      const doc = editor.doc();
      const copies = doc.elements
        .filter((el) => selection.ids.has(el.id))
        .map((el) => ({ ...translate(el, 16, 16), id: newId(), locked: false }));
      if (copies.length === 0) return;
      editor.commit({ ...doc, elements: [...doc.elements, ...copies] });
      select(copies.map((el) => el.id));
    },

    remove() {
      const doc = editor.doc();
      const ids = doc.elements.filter((el) => selection.ids.has(el.id) && !el.locked).map((el) => el.id);
      editor.commit(removeElements(doc, new Set(ids)));
      select([...selection.ids].filter((id) => !ids.includes(id)));
    },
  };
}
