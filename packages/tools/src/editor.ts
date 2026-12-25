// El editor: junta dibujo + historial + zoom + herramienta activa.
// No sabe de React ni de qué modo es: eso se lo dan las opciones.
import { createHistory, type Point, type Size } from "@dottosora/core";
import type { TextRequest, Tool, ToolHost, ToolPointer, ToolStyle } from "./tool";

/** pantalla = dibujo × scale + (x, y) */
export type View = { x: number; y: number; scale: number };

export type EditorPointer = {
  x: number;
  y: number;
  /** En ms (event.timeStamp) */
  time: number;
  pressure?: number;
  shift: boolean;
};

export type EditorOptions<Doc> = {
  doc: Doc;
  style: ToolStyle;
  tools: Record<string, Tool<Doc>>;
  /** Zoom y posición iniciales; se recalcula hasta que el usuario mueva la vista */
  fit: (size: Size) => View;
  draw: (ctx: CanvasRenderingContext2D, doc: Doc, view: View, size: Size) => void;
  onChange: (doc: Doc) => void;
  onPickColor: (color: string) => void;
  onEditText: (request: TextRequest) => void;
  /** La herramienta pide volver a la anterior */
  onToolDone: () => void;
};

/** Sin <Doc>: quien lo usa no necesita saber el tipo de dibujo */
export type Editor = {
  setTool: (id: string | null) => void;
  setStyle: (style: ToolStyle) => void;
  down: (e: EditorPointer) => void;
  move: (e: EditorPointer) => void;
  up: (e: EditorPointer) => void;
  key: (key: string, shift: boolean) => boolean;
  /** Esc. true = había algo a medias y se canceló */
  cancel: () => boolean;
  undo: () => void;
  redo: () => void;
  /** Mueve la vista (px de pantalla) */
  pan: (dx: number, dy: number) => void;
  /** factor > 1 acerca. Sin centro, el de la pantalla */
  zoom: (factor: number, center?: Point) => void;
  /** Vuelve al zoom y la posición iniciales */
  fitView: () => void;
  resize: (size: Size) => void;
  paint: (ctx: CanvasRenderingContext2D) => void;
  toScreen: (p: Point) => Point;
  view: () => View;
  cursor: () => string;
  /** Avisa cuando hay que repintar. Devuelve cómo dejar de escuchar */
  subscribe: (listener: () => void) => () => void;
};

/** Para paneles que cambian el dibujo sin ser una herramienta */
export type DocEditor<Doc> = Editor &
  Pick<ToolHost<Doc>, "doc" | "shown" | "commit" | "redraw">;

/** Ms entre dos cambios del mismo grupo para que cuenten como uno */
const GROUP_MS = 800;
const MIN_SCALE = 0.02;
const MAX_SCALE = 64;

export function createEditor<Doc>(options: EditorOptions<Doc>): DocEditor<Doc> {
  const history = createHistory(options.doc);
  let preview: Doc | null = null;
  let style = options.style;
  let tool: Tool<Doc> | null = null;
  let size: Size = { width: 1, height: 1 };
  let view: View = { x: 0, y: 0, scale: 1 };
  let viewTouched = false;
  let pressed = false;
  let lastGroup: { name: string; time: number } | null = null;
  const listeners = new Set<() => void>();
  const redraw = () => listeners.forEach((l) => l());

  const host: ToolHost<Doc> = {
    doc: history.present,
    shown: () => preview ?? history.present(),
    style: () => style,
    preview(doc) {
      preview = doc;
      redraw();
    },
    commit(doc, group) {
      preview = null;
      // Mismo objeto = no cambió nada: no se llena el historial
      if (doc !== history.present()) {
        const now = performance.now();
        // Sustituye al anterior del mismo grupo en vez de añadir otro paso
        if (group && lastGroup?.name === group && now - lastGroup.time < GROUP_MS) history.undo();
        lastGroup = group ? { name: group, time: now } : null;
        history.push(doc);
        options.onChange(doc);
      }
      redraw();
    },
    redraw,
    pan(dx, dy) {
      view = { ...view, x: view.x + dx, y: view.y + dy };
      viewTouched = true;
      redraw();
    },
    pickColor: options.onPickColor,
    editText: options.onEditText,
    done: options.onToolDone,
  };

  const toTool = (e: EditorPointer): ToolPointer => ({
    point: {
      x: (e.x - view.x) / view.scale,
      y: (e.y - view.y) / view.scale,
      ...(e.pressure !== undefined && { pressure: e.pressure }),
    },
    screen: { x: e.x, y: e.y },
    time: e.time,
    shift: e.shift,
    scale: view.scale,
  });

  const cancel = () => {
    pressed = false;
    return tool?.cancel?.(host) ?? false;
  };

  const travel = (step: () => Doc) => {
    cancel(); // la selección o el trazo a medias son de la versión anterior
    lastGroup = null;
    const before = history.present();
    const doc = step();
    if (doc !== before) options.onChange(doc);
    redraw();
  };

  return {
    setTool(id) {
      const next = (id !== null && options.tools[id]) || null;
      if (next === tool) return;
      pressed = false;
      tool?.leave?.(host);
      tool = next;
      redraw();
    },
    setStyle(next) {
      style = next;
    },
    down(e) {
      pressed = true;
      tool?.down?.(toTool(e), host);
    },
    move(e) {
      tool?.move?.(toTool(e), host, pressed);
    },
    up(e) {
      if (!pressed) return; // se canceló con Esc sin soltar el botón
      pressed = false;
      tool?.up?.(toTool(e), host);
    },
    key: (key, shift) => tool?.key?.(key, host, shift) ?? false,
    cancel,
    doc: host.doc,
    shown: host.shown,
    commit: host.commit,
    redraw,
    undo: () => travel(history.undo),
    redo: () => travel(history.redo),
    pan: host.pan,
    zoom(factor, center = { x: size.width / 2, y: size.height / 2 }) {
      const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, view.scale * factor));
      const k = scale / view.scale;
      // El punto bajo el cursor no se mueve
      view = {
        scale,
        x: center.x - (center.x - view.x) * k,
        y: center.y - (center.y - view.y) * k,
      };
      viewTouched = true;
      redraw();
    },
    fitView() {
      viewTouched = false;
      view = options.fit(size);
      redraw();
    },
    resize(next) {
      size = next;
      if (!viewTouched) view = options.fit(size);
      redraw();
    },
    paint(ctx) {
      options.draw(ctx, host.shown(), view, size);
      if (!tool?.drawOverlay) return;
      ctx.save();
      ctx.translate(view.x, view.y);
      ctx.scale(view.scale, view.scale);
      tool.drawOverlay(ctx, view.scale, host);
      ctx.restore();
    },
    toScreen: (p) => ({ x: p.x * view.scale + view.x, y: p.y * view.scale + view.y }),
    view: () => view,
    cursor: () => tool?.cursor ?? "default",
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
