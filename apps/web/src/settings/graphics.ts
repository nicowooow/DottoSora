// Con qué se pinta el dibujo: la tarjeta gráfica o el procesador. Se guarda en el
// navegador (localStorage) y vale para toda la app.
// La gráfica es más fluida, pero con muchos trazos y zoom rápido el navegador
// tiraba algunas Intel y parpadeaba la ventana entera. Si se cae, se sigue con el
// procesador hasta volver a abrir.
import { useSyncExternalStore } from "react";
import { getPainter, onPainterChange, setPainter } from "@dottosora/core";
import { callDesktop, isDesktop } from "@utils/desktop";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";

/** auto = la gráfica si es dedicada; si no, el procesador */
export type GraphicsChoice = "auto" | "gpu" | "cpu";

const KEY = "dottosora:graphics";
const DEDICATED = /nvidia|geforce|radeon (rx|pro)/i;

function load(): GraphicsChoice {
  try {
    const saved = readLocalStorage(KEY);
    return saved === "gpu" || saved === "cpu" ? saved : "auto";
  } catch {
    return "auto"; // localStorage bloqueado
  }
}

let card: string | null | undefined;
/** La gráfica que usa el navegador. null = no lo dice, o no usa ninguna */
function graphicsCard(): string | null {
  if (card === undefined) {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    card = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // solo era para preguntar
  }
  return card;
}

let choice = load();
/** La app elige la gráfica al arrancar (graphics.rs) */
const startedWithCpu = choice === "cpu";
let failed = false;
const listeners = new Set<() => void>();

function apply() {
  const useCard =
    !failed && (choice === "gpu" || (choice === "auto" && DEDICATED.test(graphicsCard() ?? "")));
  setPainter(useCard ? "gpu" : "cpu");
}
apply();

export function setGraphicsChoice(next: GraphicsChoice) {
  choice = next;
  failed = false; // elegirla otra vez = volver a probar
  apply();
  listeners.forEach((l) => l());
  try {
    saveLocalStorage(KEY, next);
  } catch {
    // localStorage bloqueado: vale hasta recargar
  }
  if (isDesktop) callDesktop("set_dedicated_graphics", { on: next !== "cpu" }).catch(() => {});
}

/** La gráfica se cayó con el dibujo abierto. false = ya no se pintaba con ella */
export function graphicsFailed(): boolean {
  if (getPainter() === "cpu") return false;
  failed = true;
  apply();
  return true;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useGraphicsChoice = () => useSyncExternalStore(subscribe, () => choice);
export const usePainter = () => useSyncExternalStore(onPainterChange, getPainter);

/** La app tiene que volver a abrirse para cambiar de gráfica */
export const needsRestart = (next: GraphicsChoice) =>
  isDesktop && startedWithCpu !== (next === "cpu");
