// El mismo dibujo con solo una parte: algunas capas, o lo seleccionado.
import { cellsContent, newLayer, type Clip, type Layer } from "@dottosora/tools";
import { toPixelDoc, toSceneDoc } from "@/drawing/project-doc";
import type { Project } from "./types";

function pick<Content>(layers: Layer<Content>[], ids: ReadonlySet<string>): Layer<Content>[] {
  return layers.flatMap((layer, i) => {
    if (!ids.has(layer.id)) return [];
    // Recortada a una que no va: se queda sin recortar
    const base = layer.clip && layers.slice(0, i).findLast((l) => !l.clip);
    return [{ ...layer, visible: true, clip: Boolean(base && ids.has(base.id)) }];
  });
}

export function withOnlyLayers(project: Project, ids: ReadonlySet<string>): Project {
  if (project.mode === "pixel-art") {
    return { ...project, layers: pick(toPixelDoc(project).layers, ids) };
  }
  return { ...project, layers: pick(toSceneDoc(project).layers, ids) };
}

/** clip = lo que daría Ctrl+C */
export function withOnlyClip(project: Project, clip: Clip): Project {
  if (project.mode === "pixel-art") {
    if (clip.kind !== "pixels") return project;
    return { ...project, layers: [newLayer("Selección", cellsContent(clip.cells))] };
  }
  if (clip.kind !== "scene") return project;
  return { ...project, layers: [newLayer("Selección", clip.elements)] };
}
