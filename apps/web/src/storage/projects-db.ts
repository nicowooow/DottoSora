// Guardar proyectos en el navegador con IndexedDB.
// ¿Por qué no localStorage? Solo admite ~5 MB y texto; los dibujos
// (trazos, píxeles, imágenes) pueden pesar mucho más. IndexedDB guarda
// objetos tal cual y aguanta cientos de MB.
import type { Material } from "@/materials/types";
import type { Folder, Mode, Project } from "@/project/types";

const DB_NAME = "dottosora";
const DB_VERSION = 3; // 2: carpetas · 3: materiales
const PROJECTS = "projects";
const FOLDERS = "folders";
const MATERIALS = "materials";

let connection: Promise<IDBDatabase> | null = null;

/** Abre la base de datos (la crea la primera vez). Una sola conexión para todo */
function openDb(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    // Solo se ejecuta al crearla o al subir DB_VERSION
    request.onupgradeneeded = () => {
      for (const name of [PROJECTS, FOLDERS, MATERIALS]) {
        if (!request.result.objectStoreNames.contains(name)) {
          request.result.createObjectStore(name, { keyPath: "id" });
        }
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Otra pestaña con una versión más nueva: se le deja paso
      db.onversionchange = () => {
        db.close();
        connection = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    // Otra pestaña sigue con la versión anterior
    request.onblocked = () => reject(new Error("blocked"));
  }).catch((error: unknown) => {
    connection = null; // que se pueda volver a intentar
    throw error;
  });
  return connection;
}

/** IndexedDB usa eventos; esto lo convierte en una Promise para usar await */
function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function store(name: string, mode: IDBTransactionMode) {
  const db = await openDb();
  return db.transaction(name, mode).objectStore(name);
}

// ---------- Dibujos ----------

/**
 * Guarda (o sobrescribe si ya existe ese id). La carpeta es la que diga la base
 * de datos: pudo cambiarse en la galería con el dibujo abierto.
 */
export async function saveProject(project: Project) {
  const projects = await store(PROJECTS, "readwrite");
  const stored = (await done(projects.get(project.id))) as Project | undefined;
  const { folderId, openedAt } = stored ?? project;
  await done(projects.put({ ...project, folderId, openedAt, deletedAt: undefined }));
}

/** Cambia solo parte del guardado. Si no está guardado, no hace nada */
export async function updateProject(
  id: string,
  change: Partial<Pick<Project, "name" | "guides" | "view" | "folderId" | "openedAt" | "deletedAt" | "webUpdatedAt">>,
) {
  const projects = await store(PROJECTS, "readwrite");
  const stored = (await done(projects.get(id))) as Project | undefined;
  if (stored) await done(projects.put({ ...stored, ...change }));
}

/** Lista los dibujos, del más reciente al más antiguo. Sin la papelera, salvo que se pida */
export async function listProjects({
  mode,
  withDeleted = false,
}: { mode?: Mode; withDeleted?: boolean } = {}): Promise<Project[]> {
  const all = (await done((await store(PROJECTS, "readonly")).getAll())) as Project[];
  return all
    .filter((p) => (!mode || p.mode === mode) && (withDeleted || !p.deletedAt))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Borra para siempre. Para la papelera: updateProject con deletedAt */
export async function deleteProjects(ids: string[]) {
  const projects = await store(PROJECTS, "readwrite");
  await Promise.all(ids.map((id) => done(projects.delete(id))));
}

// ---------- Carpetas ----------

/** Sin mode, las de los tres */
export async function listFolders(mode?: Mode): Promise<Folder[]> {
  const all = (await done((await store(FOLDERS, "readonly")).getAll())) as Folder[];
  return all.filter((f) => !mode || f.mode === mode);
}

export async function saveFolder(folder: Folder) {
  await done((await store(FOLDERS, "readwrite")).put(folder));
}

export async function deleteFolders(ids: string[]) {
  const folders = await store(FOLDERS, "readwrite");
  await Promise.all(ids.map((id) => done(folders.delete(id))));
}

// ---------- Materiales ----------

/** Del más antiguo al más nuevo */
export async function listMaterials(): Promise<Material[]> {
  const all = (await done((await store(MATERIALS, "readonly")).getAll())) as Material[];
  return all.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveMaterial(material: Material) {
  await done((await store(MATERIALS, "readwrite")).put(material));
}

export async function deleteMaterial(id: string) {
  await done((await store(MATERIALS, "readwrite")).delete(id));
}
