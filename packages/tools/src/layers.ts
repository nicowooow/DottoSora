// Capas, como en ibis Paint. El dibujo es una pila de capas, de la de abajo a la
// de arriba, y cada una tiene su contenido: elementos (Canvas y Vectorial) o
// celdas (Pixel Art).
// Las herramientas no saben de capas: ven la ACTIVA como si fuera todo el dibujo.
import { canvasOptions, onPainterChange, type Color } from "@dottosora/core";
import type { DocEditor } from "./editor";
import type { Tool, ToolHost } from "./tool";

/** Cómo se mezcla con lo de debajo: los nombres del canvas */
export type BlendMode =
  | "source-over" | "multiply" | "screen" | "overlay" | "darken" | "lighten"
  | "color-dodge" | "color-burn" | "hard-light" | "soft-light" | "difference" | "lighter";

export type LayerInfo = {
  id: string;
  name: string;
  visible: boolean;
  /** Se ve, pero no se puede dibujar en ella */
  locked: boolean;
  /** 0–1 */
  opacity: number;
  blend: BlendMode;
  /** Solo se ve donde hay algo en la capa de debajo */
  clip: boolean;
};
export type Layer<Content> = LayerInfo & { content: Content };
export type LayeredDoc<Content> = { layers: Layer<Content>[]; background: Color };

export const newLayer = <Content>(name: string, content: Content): Layer<Content> => ({
  id: crypto.randomUUID(),
  name,
  visible: true,
  locked: false,
  opacity: 1,
  blend: "source-over",
  clip: false,
  content,
});

/** Qué capa está activa. Va aparte del dibujo: elegir otra no es un paso de deshacer */
export type ActiveLayer = { id: string | null };

/** Si la activa ya no existe (se deshizo), la de arriba */
export const activeLayerOf = <Content>(doc: LayeredDoc<Content>, active: ActiveLayer) =>
  doc.layers.find((l) => l.id === active.id) ?? doc.layers[doc.layers.length - 1];

/** Cómo se convierte el contenido de una capa en lo que usan las herramientas, y al revés */
export type LayerLens<Content, View> = {
  view: (content: Content, background: Color) => View;
  content: (view: View) => Content;
};

export function createLayerView<Content, View extends { background: Color }>(
  active: ActiveLayer,
  lens: LayerLens<Content, View>,
) {
  // La misma capa da siempre el mismo objeto: las herramientas y React lo comparan
  const views = new WeakMap<Layer<Content>, View>();

  const pick = (doc: LayeredDoc<Content>): View => {
    const layer = activeLayerOf(doc, active);
    let view = views.get(layer);
    if (view?.background !== doc.background) {
      view = lens.view(layer.content, doc.background);
      views.set(layer, view);
    }
    return view;
  };

  /** El dibujo con la capa activa cambiada */
  const put = (doc: LayeredDoc<Content>, view: View): LayeredDoc<Content> => {
    if (view === pick(doc)) return doc;
    const old = activeLayerOf(doc, active);
    const layer = { ...old, content: lens.content(view) };
    views.set(layer, view);
    return {
      background: view.background,
      layers: doc.layers.map((l) => (l === old ? layer : l)),
    };
  };

  const hosts = new WeakMap<ToolHost<LayeredDoc<Content>>, ToolHost<View>>();
  const hostOf = (host: ToolHost<LayeredDoc<Content>>): ToolHost<View> => {
    let mapped = hosts.get(host);
    if (!mapped) {
      mapped = {
        ...host,
        doc: () => pick(host.doc()),
        shown: () => pick(host.shown()),
        preview: (view) => host.preview(view && put(host.doc(), view)),
        commit: (view, group) => host.commit(put(host.doc(), view), group),
      };
      hosts.set(host, mapped);
    }
    return mapped;
  };

  return {
    pick,

    /** Herramienta de una capa → herramienta del dibujo entero */
    tool: (tool: Tool<View>): Tool<LayeredDoc<Content>> => ({
      get cursor() {
        return tool.cursor; // algunas lo cambian sobre la marcha
      },
      down: (e, host) => tool.down?.(e, hostOf(host)),
      move: (e, host, pressed) => tool.move?.(e, hostOf(host), pressed),
      up: (e, host) => tool.up?.(e, hostOf(host)),
      out: (host) => tool.out?.(hostOf(host)),
      holds: (e, host) => tool.holds?.(e, hostOf(host)) ?? false,
      key: (key, host, shift) => tool.key?.(key, hostOf(host), shift) ?? false,
      cancel: (host) => tool.cancel?.(hostOf(host)) ?? false,
      leave: (host) => tool.leave?.(hostOf(host)),
      drawOverlay: (ctx, scale, host) => tool.drawOverlay?.(ctx, scale, hostOf(host)),
    }),

    /** El editor visto desde la capa activa. canEdit = false: no se guarda el cambio */
    editor: (editor: DocEditor<LayeredDoc<Content>>, canEdit: () => boolean): DocEditor<View> => ({
      ...editor,
      doc: () => pick(editor.doc()),
      shown: () => pick(editor.shown()),
      commit: (view, group) => {
        if (canEdit()) editor.commit(put(editor.doc(), view), group);
      },
    }),
  };
}

// ---------- Pintar ----------

const pool: CanvasRenderingContext2D[] = [];
onPainterChange(() => pool.splice(0));
/** Canvas aparte, vacío y con el mismo tamaño y zoom. index: uno para cada uso a la vez */
function scratch(ctx: CanvasRenderingContext2D, index: number): CanvasRenderingContext2D {
  const out = (pool[index] ??= document.createElement("canvas").getContext("2d", canvasOptions())!);
  const { width, height } = ctx.canvas;
  out.resetTransform();
  if (out.canvas.width !== width || out.canvas.height !== height) {
    out.canvas.width = width;
    out.canvas.height = height;
  } else {
    out.clearRect(0, 0, width, height);
  }
  out.setTransform(ctx.getTransform());
  return out;
}

function stamp(
  ctx: CanvasRenderingContext2D,
  from: CanvasRenderingContext2D,
  operation: GlobalCompositeOperation,
  opacity = 1,
) {
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = operation;
  ctx.drawImage(from.canvas, 0, 0);
  ctx.restore();
}

export function drawLayers<Content>(
  ctx: CanvasRenderingContext2D,
  layers: Layer<Content>[],
  draw: (ctx: CanvasRenderingContext2D, content: Content) => void,
) {
  for (let i = 0; i < layers.length; ) {
    const base = layers[i++];
    // Las recortadas van con la primera de debajo que no lo está
    const clipped: Layer<Content>[] = [];
    while (layers[i]?.clip) clipped.push(layers[i++]);
    if (!base.visible) continue;

    const shown = clipped.filter((l) => l.visible);
    if (shown.length === 0 && base.opacity === 1 && base.blend === "source-over") {
      draw(ctx, base.content);
      continue;
    }
    const group = scratch(ctx, 0);
    draw(group, base.content);
    if (shown.length > 0) {
      const mask = scratch(ctx, 1);
      stamp(mask, group, "source-over");
      for (const layer of shown) {
        const one = scratch(ctx, 2);
        draw(one, layer.content);
        stamp(one, mask, "destination-in");
        stamp(group, one, layer.blend, layer.opacity);
      }
    }
    stamp(ctx, group, base.blend, base.opacity);
  }
}

/** null = se puede dibujar en la capa activa */
export function whyBlocked<Content>(
  doc: LayeredDoc<Content>,
  active: ActiveLayer,
): string | null {
  const layer = activeLayerOf(doc, active);
  if (layer.locked) return `«${layer.name}» está bloqueada`;
  if (!layer.visible) return `«${layer.name}» está oculta`;
  return null;
}

// ---------- Panel ----------

export type LayersState = {
  /** De abajo arriba */
  layers: LayerInfo[];
  activeId: string;
  background: Color;
};

export type LayerActions<Content> = {
  empty: () => Content;
  isEmpty: (content: Content) => boolean;
  /** Copia para una capa duplicada */
  copy: (content: Content) => Content;
  /** Las dos capas en una */
  merge: (lower: Layer<Content>, upper: Layer<Content>, background: Color) => Layer<Content>;
  /** Lo que tapa el fondo entero (pintado con el bote) se quita al cambiar el fondo */
  withoutBackdrop: (content: Content) => Content;
  drawThumb: (canvas: HTMLCanvasElement, content: Content) => void;
  /** Contenido de otro dibujo, preparado para este */
  adopt: (content: Content) => Content;
};

export type Layers = ReturnType<typeof createLayers>;

export function createLayers<Content>(
  editor: DocEditor<LayeredDoc<Content>>,
  active: ActiveLayer,
  actions: LayerActions<Content>,
) {
  let cache: { doc: LayeredDoc<Content>; state: LayersState } | null = null;

  const state = (): LayersState => {
    const doc = editor.doc();
    const activeId = activeLayerOf(doc, active).id;
    // El mismo objeto mientras no cambie nada: React lo compara
    if (cache?.doc !== doc || cache.state.activeId !== activeId) {
      cache = { doc, state: { layers: doc.layers, activeId, background: doc.background } };
    }
    return cache.state;
  };

  const indexOf = (id: string) => editor.doc().layers.findIndex((l) => l.id === id);
  const commit = (layers: Layer<Content>[], group?: string) =>
    editor.commit({ ...editor.doc(), layers }, group);

  const select = (id: string) => {
    if (id === activeLayerOf(editor.doc(), active).id) return;
    editor.settle(); // lo elegido o la curva a medias son de la otra capa
    active.id = id;
    editor.redraw();
  };

  /** ¿Se puede unir con la de debajo sin que cambie lo que se ve? */
  const canMerge = (id: string) => {
    const { layers } = editor.doc();
    const index = indexOf(id);
    const upper = layers[index], lower = layers[index - 1];
    if (!lower || !upper.visible || !lower.visible || upper.locked || lower.locked) return false;
    // Si una de las dos es base de un recorte, al unirlas el recorte cambiaría
    return upper.clip || (!lower.clip && !layers[index + 1]?.clip);
  };

  /** Pone una capa encima de otra y la deja activa */
  const insert = (layer: Layer<Content>, above: string) => {
    commit(editor.doc().layers.toSpliced(indexOf(above) + 1, 0, layer));
    active.id = layer.id;
    editor.redraw();
  };

  return {
    state,
    select,
    canMerge,
    /** Por qué no se puede dibujar en la activa; null = se puede */
    blocked: () => whyBlocked(editor.doc(), active),

    /** Las capas con lo que tienen dentro */
    contents: () => editor.doc().layers,

    /** Cambia lo que tiene una capa, en un solo paso de deshacer */
    edit(id: string, change: (content: Content) => Content) {
      editor.settle();
      const index = indexOf(id);
      const layer = editor.doc().layers[index];
      commit(editor.doc().layers.with(index, { ...layer, content: change(layer.content) }));
    },

    /** Lo mismo en todas, como un solo paso de deshacer. La que no cambie devuelve su mismo contenido */
    editAll(change: (content: Content, id: string) => Content) {
      editor.settle();
      const { layers } = editor.doc();
      const next = layers.map((l) => {
        const content = change(l.content, l.id);
        return content === l.content ? l : { ...l, content };
      });
      if (next.some((l, i) => l !== layers[i])) commit(next);
    },

    add(name?: string) {
      editor.settle();
      const { layers } = editor.doc();
      const used = layers.map((l) => Number(/^Capa (\d+)$/.exec(l.name)?.[1] ?? 0));
      insert(
        newLayer(name ?? `Capa ${Math.max(0, ...used) + 1}`, actions.empty()),
        state().activeId,
      );
    },

    /** Encima de todas. Tienen que ser de un dibujo del mismo tipo */
    addFrom(layers: Layer<unknown>[]) {
      if (layers.length === 0) return;
      editor.settle();
      const copies = layers.map((l) => ({
        ...l,
        id: crypto.randomUUID(),
        content: actions.adopt(l.content as Content),
      }));
      copies[0].clip = false; // no a la que ya había aquí
      commit([...editor.doc().layers, ...copies]);
      active.id = copies[copies.length - 1].id;
      editor.redraw();
    },

    duplicate(id: string) {
      editor.settle();
      const layer = editor.doc().layers[indexOf(id)];
      insert(
        {
          ...layer,
          id: crypto.randomUUID(),
          name: `${layer.name} (copia)`,
          content: actions.copy(layer.content),
        },
        id,
      );
    },

    remove(id: string) {
      editor.settle();
      const { layers } = editor.doc();
      if (layers.length < 2) return; // siempre queda una donde dibujar
      const index = indexOf(id);
      const next = layers[index - 1] ?? layers[index + 1];
      if (id === state().activeId) active.id = next.id;
      commit(layers.filter((l) => l.id !== id));
    },

    clear(id: string) {
      editor.settle();
      const index = indexOf(id);
      const layer = editor.doc().layers[index];
      if (layer.locked || actions.isEmpty(layer.content)) return;
      commit(editor.doc().layers.with(index, { ...layer, content: actions.empty() }));
    },

    /** to = su nueva posición, contando desde abajo */
    move(id: string, to: number) {
      editor.settle();
      const { layers } = editor.doc();
      const from = indexOf(id);
      if (from === to || to < 0 || to >= layers.length) return;
      commit(layers.toSpliced(from, 1).toSpliced(to, 0, layers[from]));
    },

    /** Une una capa con la de debajo */
    mergeDown(id: string) {
      if (!canMerge(id)) return;
      editor.settle();
      const index = indexOf(id);
      const { layers, background } = editor.doc();
      const lower = layers[index - 1];
      const merged = { ...actions.merge(lower, layers[index], background), id: lower.id, name: lower.name };
      active.id = merged.id;
      commit(layers.toSpliced(index - 1, 2, merged));
    },

    change(id: string, change: Partial<Omit<LayerInfo, "id">>) {
      if (change.locked || change.visible === false) editor.settle();
      commit(
        editor.doc().layers.map((l) => (l.id === id ? { ...l, ...change } : l)),
        // Arrastrar el deslizador es un solo paso de deshacer
        change.opacity === undefined ? undefined : `opacidad-${id}`,
      );
    },

    /** Cambia el fondo entero, también si se pintó por encima con el bote */
    setBackground(background: Color) {
      editor.settle();
      const layers = editor.doc().layers.map((l) => {
        const content = actions.withoutBackdrop(l.content);
        return content === l.content ? l : { ...l, content };
      });
      editor.commit({ layers, background }, "fondo"); // el selector manda muchos seguidos
    },

    drawThumb(canvas: HTMLCanvasElement, id: string) {
      const layer = editor.doc().layers[indexOf(id)];
      if (layer) actions.drawThumb(canvas, layer.content);
    },
  };
}
