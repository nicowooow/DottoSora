// Exportar el dibujo como PNG. Se pinta de nuevo a su tamaño real, así que
// no depende del zoom ni de lo que se vea en pantalla.
import { paintProject } from "./paint-project";
import type { Project } from "./types";

/** Límite de los navegadores para el lado de un canvas */
const MAX_SIDE = 16_384;

/** Nombre de archivo válido en Windows/Mac (quita / \ : * ? " < > | ,) */
export function fileName(project: Project) {
  return project.name.replace(/[\\/:*?"<>|,]/g, "-").trim() || "dibujo";
}

export function exportImage(project: Project): Promise<Blob> {
  const out = document.createElement("canvas");
  paintProject(out, project, ({ width, height }) => Math.min(1, MAX_SIDE / Math.max(width, height)));

  return new Promise((resolve, reject) =>
    out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}
