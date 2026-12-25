// Mueve el cursor que está bajo el puntero: el navegador no admite cursores
// animados, así que se le van dando los fotogramas uno a uno.
import type { CursorId } from "./cursors";

type Animation = {
  /** El punto que pulsa */
  x: number;
  y: number;
  /** Lo que dura cada fotograma, y cuánto descansa en el primero */
  ms: number;
  pausa: number;
  css: string;
  /** PNG en base64, a tamaño normal y al doble */
  f: string[][];
};

/** Cada cuánto se mira si es otro, al mover el puntero (ms) */
const LOOK_MS = 150;

/**
 * show: cambia la imagen de un cursor en toda la app; null = la fija.
 * Devuelve cómo pararlo.
 */
export function animateCursors(show: (id: CursorId, css: string | null) => void): () => void {
  let animations: Partial<Record<CursorId, Animation>> = {};
  let ids: CursorId[] = [];
  let target: Element | null = null;
  let active: CursorId | null = null;
  let frame = 0;
  let timer = 0;
  let looked = 0;
  let pressed = false;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const stop = new AbortController();

  const draw = (id: CursorId, index: number) => {
    const { x, y, css, f } = animations[id]!;
    const [normal, double] = f[index].map((data) => `url("data:image/png;base64,${data}")`);
    show(id, `image-set(${normal} 1x, ${double} 2x) ${x} ${y}, ${css}`);
  };

  /** Cuál se ve ahora: el que tenga puesto su fotograma el elemento de debajo */
  const find = (): CursorId | null => {
    if (!target?.isConnected) return null;
    const css = getComputedStyle(target).cursor;
    return ids.find((id) => css.includes(animations[id]!.f[id === active ? frame : 0][0])) ?? null;
  };

  const rest = () => {
    clearTimeout(timer);
    if (active && frame !== 0) draw(active, 0);
    frame = 0;
  };

  const next = () => {
    clearTimeout(timer);
    if (!active || pressed || calm.matches || document.hidden) return;
    const { ms, pausa, f } = animations[active]!;
    timer = window.setTimeout(() => {
      if (!active) return;
      frame = (frame + 1) % f.length;
      draw(active, frame);
      next();
    }, frame === 0 ? ms + pausa : ms);
  };

  const look = () => {
    looked = performance.now();
    const found = find();
    if (found === active) return;
    rest();
    active = found;
    next();
  };

  const listen = <K extends keyof DocumentEventMap>(type: K, run: (e: DocumentEventMap[K]) => void) =>
    document.addEventListener(type, run, { capture: true, passive: true, signal: stop.signal });
  /** Quieto mientras se dibuja o se arrastra: no distrae ni gasta */
  const press = (now: boolean) => () => {
    pressed = now;
    rest();
    next();
  };

  // Aparte y después: la app no espera por esto, y mientras se ven los fijos
  void import("@assets/cursors/animations.json").then(({ default: loaded }) => {
    if (stop.signal.aborted) return;
    animations = loaded;
    ids = Object.keys(loaded) as CursorId[];
    for (const id of ids) draw(id, 0);
    listen("pointerover", (e) => {
      target = e.pointerType === "touch" ? null : (e.target as Element);
      look();
    });
    listen("pointermove", (e) => {
      // Sin salir del lienzo también cambia: al pasar por un tirador, por ejemplo
      if (pressed || e.pointerType === "touch" || performance.now() - looked < LOOK_MS) return;
      target = e.target as Element;
      look();
    });
    listen("pointerdown", press(true));
    listen("pointerup", press(false));
    listen("pointercancel", press(false));
    listen("visibilitychange", press(false));
    calm.addEventListener("change", press(false), { signal: stop.signal });
  }).catch(() => {}); // sin ellos, se quedan los fijos

  return () => {
    stop.abort();
    clearTimeout(timer);
    for (const id of ids) show(id, null);
  };
}
