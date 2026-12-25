// Exportar el dibujo como PNG. Se pinta de nuevo a su tamaño real, así que
// no depende del zoom ni de lo que se vea en pantalla.
import { sceneToSvg } from "@dottosora/tools";
import { toSceneDoc } from "@/drawing/project-doc";
import { loadProjectImages, paintedArea, paintProject } from "./paint-project";
import type { Project, VectorialProject } from "./types";

/** Límite de los navegadores para el lado de un canvas */
const MAX_SIDE = 16_384;

/** Nombre de archivo válido en Windows/Mac (quita / \ : * ? " < > | ,) */
export function fileName(project: Project) {
  return project.name.replace(/[\\/:*?"<>|,]/g, "-").trim() || "dibujo";
}

/** scale: cuántas veces su tamaño real · transparent: sin el color de la hoja */
export async function exportImage(
  project: Project,
  { scale, transparent }: { scale: number; transparent: boolean },
): Promise<Blob> {
  await loadProjectImages(project);
  const out = document.createElement("canvas");
  paintProject(
    out,
    project,
    ({ width, height }) => Math.min(scale, MAX_SIDE / Math.max(width, height)),
    { transparent },
  );

  return new Promise((resolve, reject) =>
    out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}

export function exportSvg(project: VectorialProject, { transparent }: { transparent: boolean }) {
  const doc = toSceneDoc(project);
  return sceneToSvg(doc, paintedArea(project), transparent ? null : doc.background);
}
