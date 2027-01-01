// Atajos de teclado: los de DottoSora y los que se ponga cada persona. Se
// guardan en el navegador (localStorage) y valen para los tres modos.
import { useSyncExternalStore } from "react";
import { MODE_TOOLS, TOOL_ITEMS, type ToolId } from "@/drawing/tool-items";
import type { Mode } from "@/project/types";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";
import { shiftedDigit } from "@utils/select-shortcut";

export const ACTIONS = {
  undo: { title: "Deshacer", shortcut: "Mod+Z" },
  redo: { title: "Rehacer", shortcut: "Mod+Shift+Z" },
  zoomIn: { title: "Acercar", shortcut: "Mod+=" },
  zoomOut: { title: "Alejar", shortcut: "Mod+-" },
  layers: { title: "Capas", shortcut: "Shift+C" },
  grid: { title: "Cuadrícula", shortcut: "Mod+'" },
  ruler: { title: "Regla", shortcut: "Shift+R" },
  toolPanel: { title: "Ajustes de la herramienta", shortcut: "S" },
  pieces: { title: "Mis piezas", shortcut: "Shift+M" },
  import: { title: "Importar", shortcut: "Mod+I" },
  export: { title: "Exportar", shortcut: "Mod+E" },
  settings: { title: "Ajustes", shortcut: "Mod+," },
  home: { title: "Inicio", shortcut: null },
  capture: { title: "Captura de pantalla", shortcut: "Mod+Shift+5" },
  thicker: { title: "Más grosor", shortcut: "=" },
  thinner: { title: "Menos grosor", shortcut: "-" },
  selectAll: { title: "Elegir todo", shortcut: "Mod+A" },
  copy: { title: "Copiar", shortcut: "Mod+C" },
  cut: { title: "Cortar", shortcut: "Mod+X" },
  duplicate: { title: "Duplicar", shortcut: "Mod+D" },
  group: { title: "Agrupar", shortcut: "Mod+G" },
  ungroup: { title: "Desagrupar", shortcut: "Mod+Shift+G" },
} satisfies Record<string, { title: string; shortcut: string | null }>;

export type ActionId = keyof typeof ACTIONS;
export type ShortcutId = ToolId | ActionId;
/** null = sin atajo */
type Keys = Record<ShortcutId, string | null>;

export const ACTION_IDS = Object.keys(ACTIONS) as ActionId[];
/** En Pixel Art no hay elementos que agrupar */
export const actionsOf = (mode: Mode) =>
  ACTION_IDS.filter((id) => mode !== "pixel-art" || (id !== "group" && id !== "ungroup"));

const ITEMS = { ...TOOL_ITEMS, ...ACTIONS };
const IDS = Object.keys(ITEMS) as ShortcutId[];
export const titleOf = (id: ShortcutId) => ITEMS[id].title;
export const defaultKey = (id: ShortcutId): string | null => ITEMS[id].shortcut;

const DEFAULTS = Object.fromEntries(IDS.map((id) => [id, defaultKey(id)])) as Keys;

// ---------- Guardar ----------

export type ShortcutSettings = {
  /** false = los de DottoSora, sin perder los propios */
  custom: boolean;
  /** Solo los cambiados */
  own: Partial<Keys>;
};

const KEY = "dottosora:shortcuts";

function load(): ShortcutSettings {
  try {
    const saved = JSON.parse(readLocalStorage(KEY) ?? "null") as Partial<ShortcutSettings> | null;
    const own = Object.fromEntries(
      Object.entries(saved?.own ?? {}).filter(
        ([id, key]) => id in ITEMS && (key === null || typeof key === "string"),
      ),
    );
    return { custom: saved?.custom === true, own };
  } catch {
    return { custom: false, own: {} }; // nada guardado, JSON roto o localStorage bloqueado
  }
}

let settings = load();
let keys: Keys = settings.custom ? { ...DEFAULTS, ...settings.own } : DEFAULTS;
const listeners = new Set<() => void>();

function change(next: ShortcutSettings) {
  settings = next;
  keys = next.custom ? { ...DEFAULTS, ...next.own } : DEFAULTS;
  listeners.forEach((l) => l());
  try {
    saveLocalStorage(KEY, JSON.stringify(next));
  } catch {
    // localStorage bloqueado: valen hasta recargar
  }
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useShortcutSettings = () => useSyncExternalStore(subscribe, () => settings);
/** Los que valen ahora */
export const useShortcutKeys = () => useSyncExternalStore(subscribe, () => keys);

export const setCustomShortcuts = (custom: boolean) => change({ ...settings, custom });
export const resetShortcuts = () => change({ custom: settings.custom, own: {} });

/** ¿Salen en la misma pantalla? El mismo atajo puede valer en modos distintos */
const meet = (a: ShortcutId, b: ShortcutId) =>
  (Object.keys(MODE_TOOLS) as Mode[]).some((mode) => {
    const inMode = (id: ShortcutId) =>
      id in TOOL_ITEMS ? MODE_TOOLS[mode].includes(id as ToolId) : actionsOf(mode).includes(id as ActionId);
    return inMode(a) && inMode(b);
  });

/**
 * Cambia un atajo (null = quitarlo) y activa los propios. Si otro lo usaba, se
 * queda sin él: devuelve cuáles.
 */
export function setShortcut(id: ShortcutId, key: string | null): ShortcutId[] {
  const now = { ...DEFAULTS, ...settings.own };
  const taken = key
    ? IDS.filter((other) => other !== id && now[other]?.toLowerCase() === key.toLowerCase() && meet(id, other))
    : [];
  const own: Partial<Keys> = { ...settings.own, [id]: key };
  for (const other of taken) own[other] = null;
  // Igual que el de siempre: no hace falta guardarlo
  for (const other of IDS) if (own[other] === DEFAULTS[other]) delete own[other];
  change({ custom: true, own });
  return taken;
}

// ---------- Teclas ----------

const isMac = /Mac|iP(hone|ad)/.test(navigator.platform);

/** "Mod+Shift+Z" → "Ctrl+Shift+Z" */
export const shortcutLabel = (key: string | null) =>
  key?.replace("Mod", isMac ? "Cmd" : "Ctrl").replace(/=$/, "+") ?? "";

/** Ya hacen algo que no se puede cambiar: cancelar, borrar, mover lo elegido... */
const FIXED = [
  "escape", "delete", "backspace", "enter", "tab", "arrowup", "arrowdown", "arrowleft", "arrowright",
  "mod+s", "mod+shift+s", "mod+v",
];
/** El navegador no los suelta */
const BROWSER = ["mod+w", "mod+t", "mod+n", "mod+shift+w", "mod+shift+t", "mod+shift+n", "mod+tab", "f5", "f11", "f12", "mod+r"];

/** Lo pulsado como atajo. null = aún solo Ctrl, Shift o Alt */
export function readKey(e: KeyboardEvent): { key: string } | { error: string } | null {
  if (["Control", "Shift", "Alt", "Meta", "AltGraph", "CapsLock"].includes(e.key)) return null;
  if (e.key === "Dead" || e.key === "Unidentified" || e.key === "Process") {
    return { error: "Esa tecla no se puede usar." };
  }
  const mods = [(e.ctrlKey || e.metaKey) && "Mod", e.shiftKey && "Shift", e.altKey && "Alt"].filter(Boolean);
  const typed = shiftedDigit(e) ?? e.key;
  const name = typed === " " ? "Espacio" : typed === "+" ? "=" : typed.length === 1 ? typed.toUpperCase() : typed;
  const key = [...mods, name].join("+");
  const plain = key.toLowerCase();
  if (FIXED.includes(plain) || FIXED.slice(0, 9).includes(name.toLowerCase())) {
    return { error: `${shortcutLabel(key)} ya tiene su función y no se puede cambiar.` };
  }
  if (BROWSER.includes(plain)) return { error: `${shortcutLabel(key)} es del navegador.` };
  return { key };
}
