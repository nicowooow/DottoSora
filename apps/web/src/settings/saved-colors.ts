// Colores que guarda el usuario desde el selector. Se quedan en el navegador
// (localStorage) y valen para todos los dibujos.
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";

const KEY = "dottosora:colors";
/** Los que caben en el selector; al pasarse se va el más antiguo */
const MAX = 40;

const isHex = (c: unknown): c is string =>
  typeof c === "string" && /^#[0-9a-f]{6}$/.test(c);

export function loadSavedColors(): string[] {
  try {
    const data: unknown = JSON.parse(readLocalStorage(KEY) ?? "[]");
    return Array.isArray(data) ? data.filter(isHex) : [];
  } catch {
    return []; // JSON roto o localStorage bloqueado
  }
}

/** Guarda el color, o lo quita si ya estaba. Devuelve la lista nueva */
export function toggleSavedColor(list: string[], color: string): string[] {
  const hex = color.toLowerCase();
  const next = list.includes(hex)
    ? list.filter((c) => c !== hex)
    : [...list, hex].slice(-MAX);
  try {
    saveLocalStorage(KEY, JSON.stringify(next));
  } catch {
    // localStorage bloqueado: al menos valen hasta recargar
  }
  return next;
}
