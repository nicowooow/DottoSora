// Proyecto guardado ↔ dibujo que usan las herramientas (doc).
import { createGrid } from "@dottosora/pixel";
import type { PixelDoc, SceneDoc } from "@dottosora/tools";
import type {
  CanvasProject,
  PixelArtProject,
  Project,
  VectorialProject,
} from "@/project/types";

export type SceneProject = CanvasProject | VectorialProject;

export const toSceneDoc = (project: SceneProject): SceneDoc => ({
  // Los dibujos guardados antes de existir las herramientas no tienen content
  elements: project.content ?? [],
  background: project.sheet.color,
});

export function toPixelDoc(project: PixelArtProject): PixelDoc {
  const infinite = project.sheet.kind === "infinite";
  return {
    grid:
      project.content?.grid ??
      // En infinito empieza vacía y crece al pintar
      (infinite ? createGrid(0, 0) : createGrid(project.width, project.height)),
    origin: project.content?.origin ?? { x: 0, y: 0 },
    infinite,
    background: project.sheet.color,
  };
}

/** El proyecto con el dibujo nuevo. El resto (nombre...) se queda como esté */
export function withSceneDoc(project: Project, doc: SceneDoc): Project {
  if (project.mode === "pixel-art") return project;
  return {
    ...project,
    content: doc.elements,
    sheet: { ...project.sheet, color: doc.background },
  };
}

export function withPixelDoc(project: Project, doc: PixelDoc): Project {
  if (project.mode !== "pixel-art") return project;
  return {
    ...project,
    content: { grid: doc.grid, origin: doc.origin },
    sheet: { ...project.sheet, color: doc.background },
  };
}
