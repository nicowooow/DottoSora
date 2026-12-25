// Antes el color de alrededor de la hoja era uno para todos los dibujos. Ahora
// cada uno tiene el suyo; los de antes de ese cambio se siguen viendo igual.
import { DEFAULT_OUTSIDE_COLOR } from "@/project/presets";
import { readLocalStorage } from "@utils/local-storage";

const KEY = "dottosora:settings";

export function oldOutsideColor(): string {
  try {
    const color = JSON.parse(readLocalStorage(KEY) ?? "null")?.colorPage;
    return typeof color === "string" ? color : DEFAULT_OUTSIDE_COLOR;
  } catch {
    return DEFAULT_OUTSIDE_COLOR; // JSON roto o localStorage bloqueado
  }
}
