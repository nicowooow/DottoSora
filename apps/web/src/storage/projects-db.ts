// Guardar proyectos en el navegador con IndexedDB.
// ¿Por qué no localStorage? Solo admite ~5 MB y texto; los dibujos
// (trazos, píxeles, imágenes) pueden pesar mucho más. IndexedDB guarda
// objetos tal cual y aguanta cientos de MB.
import type { Mode, Project } from "@/project/types";

const DB_NAME = "dottosora";
const DB_VERSION = 1;
const STORE = "projects";

/** Abre la base de datos (la crea la primera vez) */
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    // Solo se ejecuta al crearla o al subir DB_VERSION
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** IndexedDB usa eventos; esto lo convierte en una Promise para usar await */
function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function store(mode: IDBTransactionMode) {
  const db = await openDb();
  return db.transaction(STORE, mode).objectStore(STORE);
}

/** Guarda (o sobrescribe si ya existe ese id) */
export async function saveProject(project: Project) {
  await done((await store("readwrite")).put(project));
}

/** Lista los proyectos guardados, del más reciente al más antiguo */
export async function listProjects(mode?: Mode): Promise<Project[]> {
  const all = (await done((await store("readonly")).getAll())) as Project[];
  return all
    .filter((p) => !mode || p.mode === mode)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteProject(id: string) {
  await done((await store("readwrite")).delete(id));
}
