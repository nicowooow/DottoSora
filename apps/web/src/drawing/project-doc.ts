// Proyecto guardado ↔ dibujo que usan las herramientas (doc).
import { createGrid } from "@dottosora/pixel";
import {
  newLayer, type Layer, type PixelLayers, type SceneLayers,
} from "@dottosora/tools";
import type {
  CanvasProject,
  PixelArtProject,
  Project,
  VectorialProject,
} from "@/project/types";

export type SceneProject = CanvasProject | VectorialProject;

/** Sin capas (vacío, o de antes de haberlas), lo que hubiera va en la primera */
const layersOf = <Content>(layers: Layer<Content>[] | undefined, first: () => Content) =>
  layers?.length ? layers : [newLayer("Capa 1", first())];

export const toSceneDoc = (project: SceneProject): SceneLayers => ({
  layers: layersOf(project.layers, () => project.content ?? []),
  background: project.sheet.color,
});

export const toPixelDoc = (project: PixelArtProject): PixelLayers => ({
  layers: layersOf(project.layers, () => ({
    grid:
      project.content?.grid ??
      // En infinito empieza vacía y crece al pintar
      (project.sheet.kind === "infinite"
        ? createGrid(0, 0)
        : createGrid(project.width, project.height)),
    origin: project.content?.origin ?? { x: 0, y: 0 },
  })),
  background: project.sheet.color,
});

/** El proyecto con el dibujo nuevo. El resto (nombre...) se queda como esté */
export function withSceneDoc(project: Project, doc: SceneLayers): Project {
  if (project.mode === "pixel-art") return project;
  return {
    ...project,
    layers: doc.layers,
    content: undefined,
    sheet: { ...project.sheet, color: doc.background },
  };
}

export function withPixelDoc(project: Project, doc: PixelLayers): Project {
  if (project.mode !== "pixel-art") return project;
  return {
    ...project,
    layers: doc.layers,
    content: undefined,
    sheet: { ...project.sheet, color: doc.background },
  };
}
