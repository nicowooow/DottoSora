// Lo que comparten la galería y el MCP al organizar dibujos y carpetas.
import type { Folder, Mode, Project } from "./types";

const CHANGED = "dottosora:library";
/** La IA ha cambiado algo guardado: la galería, si está abierta, vuelve a leerlo */
export const libraryChanged = () => window.dispatchEvent(new Event(CHANGED));
export function onLibraryChange(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}

/** Otro dibujo igual, como recién creado */
export function copyOf(project: Project, change: Partial<Pick<Project, "name" | "folderId">> = {}): Project {
  const now = Date.now();
  return {
    ...project,
    id: crypto.randomUUID(),
    name: `${project.name} (copia)`,
    openedAt: undefined,
    webUpdatedAt: undefined,
    createdAt: now,
    updatedAt: now,
    ...change,
  };
}

export const newFolder = (mode: Mode, name: string, parentId: string | null): Folder => ({
  id: crypto.randomUUID(),
  mode,
  name,
  notes: "",
  parentId,
  createdAt: Date.now(),
});

/** "Clases / Mates". Una carpeta borrada no existe: lo de dentro cuenta como suelto */
export function folderPath(folders: Folder[], id: string | null | undefined): string | null {
  const names: string[] = [];
  const seen = new Set<string>();
  for (let f = folders.find((x) => x.id === id); f && !seen.has(f.id); f = folders.find((x) => x.id === f!.parentId)) {
    seen.add(f.id);
    names.unshift(f.name);
  }
  return names.length > 0 ? names.join(" / ") : null;
}
