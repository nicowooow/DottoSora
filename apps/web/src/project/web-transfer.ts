// Pasar los dibujos del navegador a la app de escritorio, en el mismo equipo.
// El navegador los manda (exportLibrary) y la app los guarda (importLibrary).
import { listFolders, listProjects, saveFolder, saveProject, updateProject } from "@/storage/projects-db";
import { isProject } from "./presets";
import type { Folder, Project } from "./types";

type Library = { app: "dottosora"; version: 1; projects: Project[]; folders: Folder[] };

/** Todo lo guardado, de los tres modos. La papelera no */
export async function readLibrary(): Promise<Library> {
  const [projects, folders] = await Promise.all([listProjects(), listFolders()]);
  return { app: "dottosora", version: 1, projects, folders };
}

const isLibrary = (value: unknown): value is Library => {
  const v = value as Partial<Library> | null;
  return v?.app === "dottosora" && Array.isArray(v.projects) && Array.isArray(v.folders);
};

const isFolder = (value: unknown): value is Folder => {
  const f = value as Partial<Folder> | null;
  return typeof f?.id === "string" && typeof f.name === "string" && typeof f.mode === "string";
};

export type ImportResult = {
  added: number;
  updated: number;
  /** Cambiados en los dos sitios: se guardan los dos */
  copied: number;
  same: number;
};

/**
 * Se puede repetir: solo trae lo nuevo y nunca pisa algo cambiado aquí.
 * openId: el dibujo abierto, que puede tener cambios sin guardar.
 */
export async function importLibrary(data: unknown, openId?: string): Promise<ImportResult> {
  if (!isLibrary(data)) throw new Error("no son dibujos de DottoSora");
  const [projects, folders] = await Promise.all([
    listProjects({ withDeleted: true }),
    listFolders(),
  ]);

  const knownFolders = new Set(folders.map((f) => f.id));
  for (const folder of data.folders) {
    if (isFolder(folder) && !knownFolders.has(folder.id)) await saveFolder(folder);
  }

  const result: ImportResult = { added: 0, updated: 0, copied: 0, same: 0 };
  const here = new Map(projects.map((p) => [p.id, p]));
  for (const incoming of data.projects) {
    if (!isProject(incoming)) continue;
    const webUpdatedAt = incoming.updatedAt;
    const project = { ...incoming, webUpdatedAt, openedAt: undefined };
    const old = here.get(incoming.id);

    if (!old) {
      await saveProject(project);
      result.added++;
    } else if (webUpdatedAt === (old.webUpdatedAt ?? old.updatedAt)) {
      result.same++; // en la web no ha cambiado desde la última vez
    } else if (old.updatedAt === old.webUpdatedAt && old.id !== openId) {
      await saveProject(project); // aquí no se tocó: vale el de la web
      result.updated++;
    } else {
      await saveProject({
        ...project,
        id: crypto.randomUUID(),
        name: `${incoming.name} (de la web)`,
      });
      // Para no volver a copiarlo la próxima vez
      await updateProject(old.id, { webUpdatedAt });
      result.copied++;
    }
  }
  return result;
}

// ---------- El enlace que abre la app ----------

const LINK = /^#traer=(\d{4,5})\.([\w-]{16,64})$/;

/** A dónde mandarlos, si la página se abrió desde la app; si no, null */
export function sendTarget(hash: string): string | null {
  const [, port, token] = LINK.exec(hash) ?? [];
  // Siempre a este mismo equipo, diga lo que diga el enlace
  return port && Number(port) <= 65_535 ? `http://127.0.0.1:${port}/${token}` : null;
}

export async function sendLibrary(target: string, library: Library) {
  // text/plain: así el navegador no hace una pregunta previa
  const answer = await fetch(target, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(library),
  });
  if (!answer.ok) throw new Error(String(answer.status));
}
