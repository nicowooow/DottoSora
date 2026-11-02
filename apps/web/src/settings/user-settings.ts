// Preferencias del usuario (no del dibujo): color de fondo, y más adelante
// tamaños de pincel, paleta favorita... Se guardan en el navegador
// (localStorage) y se pueden exportar/importar como .json al equipo.
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";

export type UserSettings = {
  /** Para poder migrar ajustes viejos si algún día cambia el formato */
  version: 1;
  /** Color de fondo de la página (lo de fuera de la hoja) */
  colorPage: string;
};

export const DEFAULT_SETTINGS: UserSettings = {
  version: 1,
  colorPage: "#1A1B1F",
};

const KEY = "dottosora:settings";

/** Comprobación básica (para lo que viene de localStorage o de un .json) */
export function isSettings(value: unknown): value is UserSettings {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  return s.version === 1 && typeof s.colorPage === "string";
}

/** Lee los ajustes guardados; si no hay (o están rotos), los de por defecto */
export function loadSettings(): UserSettings {
  try {
    const data: unknown = JSON.parse(readLocalStorage(KEY) ?? "null");
    // Se mezclan con los de por defecto: si añades campos nuevos, no faltan
    return isSettings(data) ? { ...DEFAULT_SETTINGS, ...data } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS; // JSON roto o localStorage bloqueado
  }
}

/** localStorage solo guarda texto: por eso JSON.stringify */
export function saveSettings(settings: UserSettings) {
  saveLocalStorage(KEY, JSON.stringify(settings));
}
