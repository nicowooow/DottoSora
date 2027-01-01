// Los dibujos y carpetas de un modo, tal como están guardados, y cómo organizarlos.
// Cada cambio se guarda primero y, si va bien, se refleja en pantalla.
import { useCallback, useEffect, useState } from "react";
import {
  deleteFolders,
  deleteProjects,
  listFolders,
  listProjects,
  saveFolder,
  saveProject,
  updateProject,
} from "@/storage/projects-db";
import { onLibraryChange } from "./folders";
import type { Folder, Mode, Project } from "./types";

type Data = { projects: Project[]; folders: Folder[] };

/** active = false: no se lee nada (la galería está cerrada) */
export function useLibrary(mode: Mode, active: boolean) {
  const [data, setData] = useState<Data | null>(null); // null = cargando
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [projects, folders] = await Promise.all([
        listProjects({ mode, withDeleted: true }),
        listFolders(mode),
      ]);
      setData({ projects, folders });
      setError(null);
    } catch {
      setError(
        "No se pudieron leer los dibujos. Si tienes DottoSora abierto en otra pestaña, recárgala y vuelve a entrar.",
      );
    }
  }, [mode]);

  useEffect(() => {
    // Al abrirse: pudo guardarse algo desde la última vez
    if (!active) return;
    void load();
    return onLibraryChange(() => void load());
  }, [active, load]);

  const { projects, folders } = data ?? { projects: [], folders: [] };

  /** Guarda y luego actualiza la pantalla. true = salió bien */
  const run = async (save: () => Promise<unknown>, next: (data: Data) => Data) => {
    try {
      await save();
      setData((current) => current && next(current));
      setError(null);
      return true;
    } catch {
      setError("No se pudo guardar el cambio.");
      return false;
    }
  };

  /** La carpeta y todas las que tiene dentro */
  const withInner = (id: string): Set<string> => {
    const ids = new Set([id]);
    // Un Set recorre también lo que se le añade mientras tanto
    for (const parent of ids) {
      for (const f of folders) if (f.parentId === parent) ids.add(f.id);
    }
    return ids;
  };

  return {
    loading: data === null && !error,
    error,
    setError,
    projects,
    folders,
    withInner,
    reload: load,

    /** Una carpeta borrada no existe: lo que estaba dentro cuenta como suelto */
    existing: (folderId: string | null | undefined) =>
      folders.find((f) => f.id === folderId) ?? null,

    addProject: (project: Project) =>
      run(
        () => saveProject(project),
        (d) => ({ ...d, projects: [project, ...d.projects] }),
      ),

    changeProject: (
      id: string,
      change: Partial<Pick<Project, "name" | "folderId" | "deletedAt">>,
    ) =>
      run(
        () => updateProject(id, change),
        (d) => ({
          ...d,
          projects: d.projects.map((p) => (p.id === id ? { ...p, ...change } : p)),
        }),
      ),

    deleteForever: (ids: string[]) =>
      run(
        () => deleteProjects(ids),
        (d) => ({ ...d, projects: d.projects.filter((p) => !ids.includes(p.id)) }),
      ),

    addFolder: (folder: Folder) =>
      run(
        () => saveFolder(folder),
        (d) => ({ ...d, folders: [...d.folders, folder] }),
      ),

    changeFolder: (folder: Folder) =>
      run(
        () => saveFolder(folder),
        (d) => ({ ...d, folders: d.folders.map((f) => (f.id === folder.id ? folder : f)) }),
      ),

    /** Borra la carpeta y las de dentro. Sus dibujos van a la papelera */
    removeFolder: (id: string) => {
      const ids = withInner(id);
      const deletedAt = Date.now();
      const inside = (p: Project) => !p.deletedAt && !!p.folderId && ids.has(p.folderId);
      return run(
        async () => {
          // Primero los dibujos: si algo falla a medias, no se quedan sin carpeta
          await Promise.all(
            projects.filter(inside).map((p) => updateProject(p.id, { deletedAt })),
          );
          await deleteFolders([...ids]);
        },
        (d) => ({
          projects: d.projects.map((p) => (inside(p) ? { ...p, deletedAt } : p)),
          folders: d.folders.filter((f) => !ids.has(f.id)),
        }),
      );
    },
  };
}
