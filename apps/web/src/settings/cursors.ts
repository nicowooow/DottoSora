// Qué cursores se ven: los de DottoSora (de serie) o los del sistema, y cuál sale
// al dibujar a mano. Se guarda en el navegador (localStorage) y vale para toda la app.
import { useSyncExternalStore } from "react";
import { animateCursors } from "@/drawing/animate-cursors";
import { CURSORS, type CursorId } from "@/drawing/cursors";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";
import "@styles/cursors.css";

export type CursorSettings = {
  theme: "own" | "system";
  /** Con lápiz, bolígrafo, pincel... Solo con los de DottoSora */
  draw: "crosshair" | "pen";
};

const KEY = "dottosora:cursors";

function load(): CursorSettings {
  try {
    const saved = JSON.parse(readLocalStorage(KEY) ?? "null") as Partial<CursorSettings> | null;
    return {
      theme: saved?.theme === "system" ? "system" : "own",
      draw: saved?.draw === "pen" ? "pen" : "crosshair",
    };
  } catch {
    return { theme: "own", draw: "crosshair" }; // JSON roto o localStorage bloqueado
  }
}

let settings = load();
const listeners = new Set<() => void>();
const { style, dataset } = document.documentElement;

/** Pone un cursor en su variable. null = el fijo */
function show(id: CursorId, css: string | null) {
  style.setProperty(`--cursor-${id}`, css ?? CURSORS[id]);
  if (id === settings.draw) style.setProperty("--cursor-draw", css ?? CURSORS[id]);
}

let stopAnimation = () => {};
function apply() {
  stopAnimation();
  stopAnimation = () => {};
  dataset.cursors = settings.theme;
  const ids = Object.keys(CURSORS) as CursorId[];
  if (settings.theme === "own") {
    ids.forEach((id) => show(id, null));
    stopAnimation = animateCursors(show);
  } else {
    // Sin las variables, cada sitio usa el del sistema
    for (const id of [...ids, "draw"]) style.removeProperty(`--cursor-${id}`);
  }
}
apply();

export function setCursorSettings(change: Partial<CursorSettings>) {
  settings = { ...settings, ...change };
  apply();
  listeners.forEach((l) => l());
  try {
    saveLocalStorage(KEY, JSON.stringify(settings));
  } catch {
    // localStorage bloqueado: vale hasta recargar
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useCursorSettings = () => useSyncExternalStore(subscribe, () => settings);
