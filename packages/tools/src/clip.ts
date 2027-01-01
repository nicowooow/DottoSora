// Lo copiado con Ctrl+C. Vale entre dibujos: Canvas y Vectorial comparten
// elementos; Pixel Art va por celdas.
import type { PixelCell } from "./pixel/marks";
import type { SceneElement } from "./scene/elements";

export type Clip =
  | { kind: "scene"; elements: SceneElement[] }
  | { kind: "pixels"; cells: PixelCell[] };

/** Lo que cualquier selección sabe hacer, sea de elementos o de celdas */
export type Clipboard = {
  selectAll: () => void;
  /** null = no hay nada elegido */
  copy: () => Clip | null;
  /** false = es de otro tipo de dibujo. center = en medio de lo que se ve, aunque el original esté a la vista */
  paste: (clip: Clip, options?: { center?: boolean }) => boolean;
  duplicate: () => void;
  remove: () => void;
};
