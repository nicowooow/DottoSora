// La herramienta y el color con los que se dibujó por última vez en cada modo:
// al abrir un dibujo se empieza con ellos.
import type { ToolId } from "@/drawing/tool-items";
import type { Mode } from "@/project/types";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";

type LastUsed = { tool: ToolId; color: string };

const key = (mode: Mode) => `dottosora:last-used:${mode}`;

/** Lo que falte o esté roto usa lo de fallback */
export function loadLastUsed(mode: Mode, toolIds: ToolId[], fallback: LastUsed): LastUsed {
  try {
    const { tool, color } = JSON.parse(readLocalStorage(key(mode)) ?? "{}") ?? {};
    return {
      // "color" abre el selector: no es una herramienta
      tool: tool !== "color" && toolIds.includes(tool) ? tool : fallback.tool,
      color: /^#[0-9a-f]{6}$/i.test(color) ? color : fallback.color,
    };
  } catch {
    return fallback; // JSON roto o localStorage bloqueado
  }
}

export function saveLastUsed(mode: Mode, used: LastUsed) {
  try {
    saveLocalStorage(key(mode), JSON.stringify(used));
  } catch {
    // localStorage bloqueado: se empieza con lo de siempre
  }
}
