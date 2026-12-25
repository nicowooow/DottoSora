// Ajustes de cada herramienta, recordados en el navegador (localStorage).
// Pixel Art va aparte: su grosor se mide en celdas, no en px.
import { pixelSetups, sceneSetups, type ToolSettings } from "@dottosora/tools";
import type { Mode } from "@/project/types";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";

type AllSettings = Record<string, ToolSettings>;

const key = (mode: Mode) => `dottosora:tools:${mode}`;

export const toolSetups = (mode: Mode) =>
  mode === "pixel-art"
    ? pixelSetups()
    : sceneSetups(mode === "canvas" ? "stroke" : "element");

/** Los guardados sobre los iniciales: lo que falte o esté roto usa el inicial */
export function loadToolSettings(mode: Mode): AllSettings {
  let saved: Record<string, Record<string, unknown> | undefined> = {};
  try {
    saved = JSON.parse(readLocalStorage(key(mode)) ?? "{}") ?? {};
  } catch {
    // JSON roto o localStorage bloqueado
  }
  return Object.fromEntries(
    Object.entries(toolSetups(mode)).map(([id, { initial }]) => {
      const valid = Object.entries(saved[id] ?? {}).filter(
        ([name, value]) =>
          typeof value === typeof initial[name as keyof ToolSettings],
      );
      return [id, { ...initial, ...Object.fromEntries(valid) }];
    }),
  );
}

export function saveToolSettings(mode: Mode, settings: AllSettings) {
  try {
    saveLocalStorage(key(mode), JSON.stringify(settings));
  } catch {
    // localStorage bloqueado: valen hasta recargar
  }
}
