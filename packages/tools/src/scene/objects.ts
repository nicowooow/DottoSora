// Lo que el panel de Seleccionar puede ver y hacer con los elementos elegidos.
import { unionRects, type Color, type Rect, type Size } from "@dottosora/core";
import type { Clip } from "../clip";
import type { Form, FormKind } from "@dottosora/vector";
import type { DocEditor } from "../editor";
import type { ToolSettings } from "../settings";
import type { ToolStyle } from "../tool";
import { toCurve } from "./curve";
import { styleKeys, styleOf, withStyle } from "./element-style";
import {
  copyElements, elementBounds, newId, removeElements, translate,
  type SceneDoc, type SceneElement, type StrokeElement,
} from "./elements";
import { formsOf, toForm, type FormStyle } from "./forms";
import { watchWriting, writingToText } from "./writing";
import { cropImage, uncropImage } from "./image-crop";
import { changeSpan, type SpanLook } from "./text-spans";
import { textStyle } from "./text-style";
import { cornerOf, keepCorner, reorder, rotateElement, scaleElement, type Order } from "./transform";

/** Los elegidos. La comparten Seleccionar, Lazo y el panel */
export type Selection = { ids: ReadonlySet<string> };

export type ObjectsState = {
  elements: SceneElement[];
  /** Rectángulo que los contiene; null = nada elegido */
  bounds: Rect | null;
  /** Alguno está bloqueado */
  locked: boolean;
  /** Cuántas piezas se mueven por separado: un grupo cuenta como una */
  units: number;
  /** Hay algún grupo entre lo elegido */
  grouped: boolean;
  /** Alguno se puede convertir en curva */
  convertible: boolean;
  /** Con uno solo elegido: formas por las que se puede cambiar */
  forms: Form[];
  /** Elementos ocultos en todo el dibujo */
  hidden: number;
  /** Ajustes que tienen todos los elegidos */
  keys: (keyof ToolSettings)[];
  style: ToolStyle | null;
};

export type Align = "left" | "center" | "right" | "top" | "middle" | "bottom";

/** Un grupo entero, o un elemento suelto */
function unitsOf(elements: SceneElement[]): { ids: Set<string>; bounds: Rect }[] {
  const units = new Map<string, SceneElement[]>();
  for (const el of elements) {
    const key = el.group ?? el.id;
    units.set(key, [...(units.get(key) ?? []), el]);
  }
  return [...units.values()].map((list) => ({
    ids: new Set(list.map((el) => el.id)),
    bounds: unionRects(list.map(elementBounds))!,
  }));
}

export type Objects = ReturnType<typeof createObjects>;

export function createObjects(
  editor: DocEditor<SceneDoc>,
  selection: Selection,
  sheet: Size | null,
  formStyle: FormStyle,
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
        units: unitsOf(elements).length,
        grouped: elements.some((el) => el.group),
        convertible: elements.some((el) => toCurve(el) !== null),
        forms: elements.length === 1 ? formsOf(first) : [],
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

  /** Mueve cada pieza entera; by = cuánto, según dónde está */
  const moveUnits = (by: (bounds: Rect, index: number) => { x: number; y: number }) => {
    const moves = new Map<string, { x: number; y: number }>();
    unitsOf(state().elements).forEach(({ ids, bounds }, i) => {
      for (const id of ids) moves.set(id, by(bounds, i));
    });
    change((el) => {
      const move = moves.get(el.id);
      return move ? translate(el, move.x, move.y) : el;
    });
  };

  const add = (copies: SceneElement[]) => {
    if (copies.length === 0) return;
    const doc = editor.doc();
    editor.commit({ ...doc, elements: [...doc.elements, ...copies] });
    select(copies.map((el) => el.id));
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

    /** Color de lo elegido. null = nada elegido que tenga color y se pueda cambiar */
    color(): Color | null {
      const el = state().elements.find((el) => el.type !== "image" && !el.locked);
      return el ? styleOf(el).color : null;
    },
    /** A todo lo elegido; las fotos no tienen color y se quedan igual */
    setColor(color: Color) {
      change((el) => (el.type === "image" ? el : withStyle(el, { color })), { group: "color" });
    },

    /** Cambia una parte del texto elegido. look null = que vuelva a ser como el resto */
    setSpan(range: { from: number; to: number }, look: SpanLook | null) {
      change(
        (el) => {
          if (el.type !== "text") return el;
          const next = { ...el, spans: changeSpan(el.text.length, el.spans, range, look) };
          return keepCorner(next, cornerOf(el));
        },
        { group: look ? `parte ${Object.keys(look).join()} ${range.from}-${range.to}` : undefined },
      );
    },

    /** Deja de las imágenes elegidas solo lo que cae en la zona. null = enteras otra vez */
    crop(zone: Rect | null) {
      change((el) => (el.type !== "image" ? el : zone ? (cropImage(el, zone) ?? el) : uncropImage(el)));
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
    canAlign: () => state().units > 1 || sheet !== null,

    align(to: Align) {
      const { bounds, units } = state();
      const area = units > 1 ? bounds : sheet && { x: 0, y: 0, ...sheet };
      if (!area) return;
      moveUnits((b) => {
        switch (to) {
          case "left": return { x: area.x - b.x, y: 0 };
          case "center": return { x: area.x + area.width / 2 - b.x - b.width / 2, y: 0 };
          case "right": return { x: area.x + area.width - b.x - b.width, y: 0 };
          case "top": return { x: 0, y: area.y - b.y };
          case "middle": return { x: 0, y: area.y + area.height / 2 - b.y - b.height / 2 };
          case "bottom": return { x: 0, y: area.y + area.height - b.y - b.height };
        }
      });
    },

    /** Mismo hueco entre todos. Los de los extremos no se mueven */
    distribute(axis: "x" | "y") {
      const side = axis === "x" ? "width" : "height";
      const all = unitsOf(state().elements).map(({ bounds }) => bounds);
      const { bounds } = state();
      if (!bounds || all.length < 3) return;
      const order = [...all.keys()].sort((a, b) => all[a][axis] - all[b][axis]);
      const gap = (bounds[side] - all.reduce((sum, b) => sum + b[side], 0)) / (all.length - 1);
      const by: number[] = [];
      let at = bounds[axis];
      for (const i of order) {
        by[i] = at - all[i][axis];
        at += all[i][side] + gap;
      }
      moveUnits((_, i) => (axis === "x" ? { x: by[i], y: 0 } : { x: 0, y: by[i] }));
    },

    group() {
      if (state().units < 2) return;
      const group = newId();
      change((el) => ({ ...el, group }), { locked: true });
    },
    ungroup() {
      if (state().grouped) change((el) => ({ ...el, group: undefined }), { locked: true });
    },

    /** Rectángulos, elipses y líneas pasan a tener nodos */
    convertToCurve() {
      change((el) => toCurve(el) ?? el);
    },

    /** Cambia el elegido por una forma perfecta */
    convertToForm(kind: FormKind) {
      const form = state().forms.find((f) => f.kind === kind);
      if (form) change((el) => toForm(el, form, formStyle));
    },

    /** Avisa al parar de escribir a mano */
    watchWriting: (onWriting: (strokes: StrokeElement[] | null) => void) =>
      watchWriting(editor, onWriting),
    writingToText(strokes: StrokeElement[], text: string, look: Pick<ToolStyle, "font" | "bold" | "italic">) {
      editor.commit(writingToText(editor.doc(), strokes, text, look));
    },

    /** Todo lo que se ve y no está bloqueado */
    selectAll() {
      const doc = editor.doc();
      select(
        doc.elements
          .filter((el) => !el.hidden && !el.locked && !(el.type === "stroke" && el.erase))
          .map((el) => el.id),
      );
    },

    copy(): Clip | null {
      const { elements } = state();
      return elements.length > 0 ? { kind: "scene", elements } : null;
    },

    /**
     * Imagen de fuera, en el centro de lo que se ve. Si no cabe, se encoge.
     * original = a su tamaño, aunque se salga
     */
    addImage({ src, width, height }: { src: string } & Size, { original = false } = {}) {
      const view = editor.visible();
      const room = sheet ?? view;
      const fit = original ? 1 : Math.min(1, (room.width * 0.9) / width, (room.height * 0.9) / height);
      add([
        {
          id: newId(),
          type: "image",
          src,
          width: width * fit,
          height: height * fit,
          x: view.x + (view.width - width * fit) / 2,
          y: view.y + (view.height - height * fit) / 2,
        },
      ]);
    },

    /** Texto de fuera, con el aspecto de la herramienta Texto */
    addText(text: string, style: ToolStyle) {
      const view = editor.visible();
      const element: SceneElement = {
        id: newId(),
        type: "text",
        x: 0,
        y: 0,
        text,
        ...textStyle(style),
      };
      const { width, height } = elementBounds(element);
      add([
        translate(
          element,
          view.x + (view.width - width) / 2,
          view.y + (view.height - height) / 2,
        ),
      ]);
    },

    paste(clip: Clip, { center = false } = {}): boolean {
      if (clip.kind !== "scene") return false;
      const b = unionRects(clip.elements.map(elementBounds));
      if (!b) return false;
      const view = editor.visible();
      const x = b.x + b.width / 2 - view.x, y = b.y + b.height / 2 - view.y;
      const seen = x > 0 && y > 0 && x < view.width && y < view.height;
      // Al lado del original si se ve; si no, en el centro de la pantalla
      add(
        seen && !center
          ? copyElements(clip.elements, 16, 16)
          : copyElements(clip.elements, view.width / 2 - x, view.height / 2 - y),
      );
      return true;
    },

    duplicate() {
      add(copyElements(state().elements, 16, 16));
    },

    remove() {
      const doc = editor.doc();
      const ids = doc.elements.filter((el) => selection.ids.has(el.id) && !el.locked).map((el) => el.id);
      editor.commit(removeElements(doc, new Set(ids)));
      select([...selection.ids].filter((id) => !ids.includes(id)));
    },
  };
}
