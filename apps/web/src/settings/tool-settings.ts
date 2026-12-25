// Ajustes de cada herramienta, recordados en el navegador (localStorage).
// Pixel Art va aparte: su grosor se mide en celdas, no en px.
import { pixelSetups, sceneSetups, type ToolSettings } from "@dottosora/tools";
import type { Mode } from "@/project/types";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";

type AllSettings = Record<string, ToolSettings>;

// v2: solo se guarda lo que el usuario cambió. Antes se guardaba todo, y los
// valores iniciales nuevos no llegaban nunca
const key = (mode: Mode) => `dottosora:tools-v2:${mode}`;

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
    Object.entries(toolSetups(mode)).map(([id, { keys, initial }]) => {
      const valid = Object.entries(saved[id] ?? {}).filter(
        ([name, value]) =>
          // Solo los que se ven en el panel: uno oculto no se podría corregir
          keys.includes(name as keyof ToolSettings) &&
          typeof value === typeof initial[name as keyof ToolSettings],
      );
      return [id, { ...initial, ...Object.fromEntries(valid) }];
    }),
  );
}

export function saveToolSettings(mode: Mode, settings: AllSettings) {
  const setups = toolSetups(mode);
  const changed = Object.fromEntries(
    Object.entries(settings).map(([id, values]) => [
      id,
      Object.fromEntries(
        setups[id].keys
          .filter((name) => values[name] !== setups[id].initial[name])
          .map((name) => [name, values[name]]),
      ),
    ]),
  );
  try {
    saveLocalStorage(key(mode), JSON.stringify(changed));
  } catch {
    // localStorage bloqueado: valen hasta recargar
  }
}
