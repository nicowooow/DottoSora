// Herramientas del MCP para los dibujos guardados: abrir, crear, ordenar en carpetas y exportar.
// A propósito no hay ninguna que borre dibujos ni carpetas.
import { exportImage, exportSvg } from "@/project/export-image";
import { exportPdf, pdfScale } from "@/project/export-pdf";
import { copyOf, folderPath, libraryChanged, newFolder } from "@/project/folders";
import { defaultFrame } from "@/project/paint-project";
import { createProject, sizeLabel } from "@/project/presets";
import type { Folder, Mode, Project } from "@/project/types";
import {
  listFolders, listProjects, saveFolder, saveProject, updateProject,
} from "@/storage/projects-db";
import { describe } from "./describe";
import { getApp, getDrawing, settled, show, ToolError, until } from "./app";
import { writeExport } from "./files";
import { ADD, CHANGE, DRAWING, FOLDER, hex, json, LOOK, number, schema, string, type Tool } from "./tool";
import { color, list, oneOf, optionalNum, text } from "./values";

const MODES: Mode[] = ["canvas", "vectorial", "pixel-art"];
const NAME_MAX = 200;
const readName = (value: string) => value.trim().slice(0, NAME_MAX);

async function findProject(id: unknown): Promise<Project> {
  const found = (await listProjects()).find((p) => p.id === id);
  if (!found) throw new ToolError(`No hay ningún dibujo con el id ${String(id)}. Mira list_drawings.`);
  return found;
}

/** Con lo que aún no se ha guardado, si es el que está abierto */
export async function liveProject(id: unknown): Promise<Project> {
  if (getApp().project?.id === id) {
    await settled();
    return getApp().project!;
  }
  return findProject(id);
}

/** null = fuera de carpetas */
async function findFolder(value: unknown, mode: Mode): Promise<Folder | null> {
  if (value == null || value === "") return null;
  const folders = await listFolders(mode);
  const byId = folders.find((f) => f.id === value);
  if (byId) return byId;
  const same = (name: string | null) => name?.toLowerCase() === String(value).trim().toLowerCase();
  const byPath = folders.filter((f) => same(folderPath(folders, f.id)));
  const found = byPath.length > 0 ? byPath : folders.filter((f) => same(f.name));
  if (found.length === 1) return found[0];
  throw new ToolError(
    found.length > 1
      ? `Hay ${found.length} carpetas «${String(value)}»: usa su id. Mira list_folders.`
      : `No hay ninguna carpeta «${String(value)}» en ${mode}. Mira list_folders, o créala con create_folder.`,
  );
}

const summary = (p: Project, folders: Folder[]) => ({
  id: p.id,
  name: p.name,
  mode: p.mode,
  size: sizeLabel(p),
  folder: folderPath(folders, p.folderId),
  updated: new Date(p.updatedAt).toISOString(),
});

export const LIBRARY_TOOLS: Tool[] = [
  {
    name: "list_drawings",
    title: "Ver los dibujos guardados",
    description: "Los dibujos de la galería, del más reciente al más antiguo (hasta 100). folder es la ruta de su carpeta; null = fuera de carpetas.",
    inputSchema: schema({ mode: { type: "string", enum: MODES } }),
    annotations: LOOK,
    run: async (args) => {
      const mode = args.mode == null ? undefined : oneOf(args, "mode", MODES);
      const [found, folders] = await Promise.all([listProjects({ mode }), listFolders(mode)]);
      return json(found.slice(0, 100).map((p) => summary(p, folders)));
    },
  },
  {
    name: "open_drawing",
    title: "Abrir un dibujo",
    description: "Abre en la app un dibujo de la galería. Falla si el que está abierto tiene cambios sin guardar.",
    inputSchema: schema({ id: string("El que da list_drawings") }, ["id"]),
    annotations: ADD,
    run: async (args) => {
      const found = await findProject(text(args, "id"));
      await show(found);
      return json(describe(await getDrawing()));
    },
  },
  {
    name: "create_drawing",
    title: "Crear un dibujo",
    description:
      "Crea un dibujo, lo guarda en la galería y lo abre. canvas = a mano alzada, vectorial = formas editables que se exportan a SVG, pixel-art = celdas. Falla si el abierto tiene cambios sin guardar.",
    inputSchema: schema(
      {
        name: { type: "string" },
        mode: { type: "string", enum: MODES },
        width: number("Ancho de la hoja en px (celdas en pixel-art). Sin ancho ni alto: 1920×1080, o 32×32"),
        height: number("Alto de la hoja"),
        infinite: { type: "boolean", description: "Lienzo infinito, sin hoja ni bordes: no lleva width ni height. Por defecto false" },
        background: hex("Color de la hoja, o del lienzo si es infinito"),
        folder: FOLDER,
      },
      ["name", "mode"],
    ),
    annotations: ADD,
    run: async (args) => {
      const mode = oneOf(args, "mode", MODES);
      const max = mode === "pixel-art" ? 1024 : 10_000;
      const infinite = args.infinite === true;
      if (infinite && (args.width != null || args.height != null)) {
        throw new ToolError("Un dibujo infinito no tiene medidas: quita «width» y «height», o «infinite».");
      }
      const created = createProject(mode);
      const old = created.mode === "pixel-art" ? created : created.size;
      const width = Math.round(optionalNum(args, "width", 1, max) ?? old.width);
      const height = Math.round(optionalNum(args, "height", 1, max) ?? old.height);
      const common = {
        name: text(args, "name"),
        folderId: (await findFolder(args.folder, mode))?.id ?? null,
        sheet: {
          ...created.sheet,
          kind: infinite ? ("infinite" as const) : ("normal" as const),
          ...(args.background != null && { color: color(args.background, "background") }),
        },
      };
      const project: Project = created.mode === "pixel-art"
        ? { ...created, ...common, width, height }
        : { ...created, ...common, size: { ...created.size, width, height } };
      if (getApp().unsaved) await show(project); // falla y explica por qué, sin crear nada
      await saveProject(project);
      libraryChanged();
      await show(project);
      return json(describe(await getDrawing()));
    },
  },
  {
    name: "rename_drawing",
    title: "Cambiar el nombre de un dibujo",
    description: "Cambia el nombre de un dibujo de la galería, o del abierto. No guarda lo dibujado.",
    inputSchema: schema({ id: string("El que da list_drawings"), name: string("Nombre nuevo") }, ["id", "name"]),
    annotations: CHANGE,
    run: async (args) => {
      const name = readName(text(args, "name"));
      const { id } = await liveProject(text(args, "id"));
      if (getApp().project?.id === id) {
        await getApp().saveName(name);
        await until(() => getApp().project?.name === name, "La app no aplicó el cambio.");
      } else await updateProject(id, { name });
      libraryChanged();
      return "Hecho.";
    },
  },
  {
    name: "duplicate_drawing",
    title: "Duplicar un dibujo",
    description:
      "Copia un dibujo entero, con sus capas: sirve para usarlo de plantilla. No abre la copia: hazlo con open_drawing y el id que devuelve.",
    inputSchema: schema(
      {
        id: string("El que da list_drawings"),
        name: string("Nombre de la copia. Sin valor: el mismo y «(copia)»"),
        folder: orNullFolder(),
      },
      ["id"],
    ),
    annotations: ADD,
    run: async (args) => {
      const project = await liveProject(text(args, "id"));
      const folderId = args.folder === undefined
        // Pudo moverse con el dibujo abierto: vale la guardada
        ? ((await findProject(project.id).catch(() => project)).folderId ?? null)
        : ((await findFolder(args.folder, project.mode))?.id ?? null);
      const copy = copyOf(project, { folderId, ...(args.name != null && { name: readName(text(args, "name")) }) });
      await saveProject(copy);
      libraryChanged();
      return json(summary(copy, await listFolders(copy.mode)));
    },
  },
  {
    name: "move_drawing",
    title: "Mover un dibujo de carpeta",
    description: "Mete un dibujo en una carpeta, o lo saca de ellas con folder: null.",
    inputSchema: schema({ id: string("El que da list_drawings"), folder: orNullFolder() }, ["id", "folder"]),
    annotations: CHANGE,
    run: async (args) => {
      if (args.folder === undefined) throw new ToolError("Falta «folder» (null = fuera de carpetas).");
      const project = await findProject(text(args, "id"));
      const folder = await findFolder(args.folder, project.mode);
      await updateProject(project.id, { folderId: folder?.id ?? null });
      libraryChanged();
      return folder ? `«${project.name}» está ahora en «${folder.name}».` : `«${project.name}» está ahora fuera de carpetas.`;
    },
  },
  {
    name: "list_folders",
    title: "Ver las carpetas",
    description: "Las carpetas de la galería. Cada modo tiene las suyas.",
    inputSchema: schema({ mode: { type: "string", enum: MODES } }),
    annotations: LOOK,
    run: async (args) => {
      const mode = args.mode == null ? undefined : oneOf(args, "mode", MODES);
      const [folders, projects] = await Promise.all([listFolders(mode), listProjects({ mode })]);
      return json(folders.map((f) => ({
        id: f.id,
        name: f.name,
        path: folderPath(folders, f.id),
        mode: f.mode,
        drawings: projects.filter((p) => p.folderId === f.id).length,
        ...(f.notes && { notes: f.notes }),
      })));
    },
  },
  {
    name: "create_folder",
    title: "Crear una carpeta",
    description: "Crea una carpeta en la galería de un modo. Si ya hay una con ese nombre en ese sitio, devuelve esa.",
    inputSchema: schema(
      {
        name: { type: "string" },
        mode: { type: "string", enum: MODES },
        parent: string("Carpeta que la contiene: nombre, ruta o id. Sin valor: ninguna"),
      },
      ["name", "mode"],
    ),
    annotations: ADD,
    run: async (args) => {
      const mode = oneOf(args, "mode", MODES);
      const name = readName(text(args, "name"));
      const parent = await findFolder(args.parent, mode);
      const folders = await listFolders(mode);
      const old = folders.find(
        (f) => f.name.toLowerCase() === name.toLowerCase() && (f.parentId ?? null) === (parent?.id ?? null),
      );
      const folder = old ?? newFolder(mode, name, parent?.id ?? null);
      if (!old) {
        await saveFolder(folder);
        libraryChanged();
      }
      return json({ id: folder.id, path: folderPath([...folders, folder], folder.id), mode, created: !old });
    },
  },
  {
    name: "export_drawing",
    title: "Exportar a un archivo",
    description: [
      "Guarda dibujos como archivo en el equipo de la persona. El formato lo dice la extensión: .png, .jpg, .webp, .pdf, o .svg (solo Vectorial).",
      "Sin ids, el abierto. Con ids, los de la galería, sin abrirlos; varios solo caben en un PDF: una página cada uno, en ese orden.",
      "Cada página del PDF mide lo que su dibujo (un A4 sale A4), con él como imagen. No escribe encima de un archivo que ya exista.",
    ].join("\n"),
    inputSchema: schema(
      {
        path: string("Ruta completa, como C:\\Users\\ana\\apuntes.pdf. Solo un nombre (apuntes.pdf): va a Descargas"),
        ids: { type: "array", items: { type: "string" }, maxItems: 50, description: "Los que da list_drawings" },
        ...DRAWING,
        scale: number("Cuántas veces su tamaño: más = más nítido. Por defecto 1 (en PDF, 2 si la hoja no es de imprimir; en Pixel Art, 8)"),
        transparent: { type: "boolean", description: "Sin el color de la hoja. JPG no sabe" },
        drawnOnly: { type: "boolean", description: "Solo lo dibujado, sin el resto de la hoja" },
      },
      ["path"],
    ),
    annotations: ADD,
    run: async (args) => {
      const path = text(args, "path").trim();
      const extension = /\.([a-z]+)$/i.exec(path)?.[1].toLowerCase();
      const asked = optionalNum(args, "scale", 0.1, 64);
      const transparent = args.transparent === true;
      const ids = args.ids == null ? null : list(args, "ids", 50);
      if (ids && args.drawingId != null) throw new ToolError("Usa «ids» o «drawingId», no los dos.");
      if (ids && ids.length > 1 && extension !== "pdf") {
        throw new ToolError("Varios dibujos solo caben en un .pdf. Para lo demás, exporta uno cada vez.");
      }
      const projects: Project[] = [];
      if (ids) for (const id of ids) projects.push(await liveProject(id));
      else projects.push((await getDrawing(args.drawingId)).project);
      const [project] = projects;

      // Las celdas tienen que medir píxeles enteros
      const scaleOf = (p: Project, usual: number) =>
        p.mode === "pixel-art" ? Math.max(1, Math.round(asked ?? 8)) : (asked ?? usual);
      const frameOf = (p: Project) =>
        args.drawnOnly === true ? { what: "drawn" as const, margin: 0 } : defaultFrame(p);
      let file: Blob;
      try {
        switch (extension) {
          case "png": case "webp": case "jpg": case "jpeg": {
            const format = extension === "jpg" ? "jpeg" : extension;
            file = await exportImage(project, {
              format, scale: scaleOf(project, 1), transparent: transparent && format !== "jpeg",
              frame: frameOf(project), quality: 0.9,
            });
            break;
          }
          case "pdf":
            file = await exportPdf(projects.map((p) => ({
              project: p, scale: scaleOf(p, pdfScale(p)), transparent, frame: frameOf(p),
            })));
            break;
          case "svg":
            if (project.mode !== "vectorial") throw new ToolError("A SVG solo se exporta desde Vectorial.");
            file = new Blob([await exportSvg(project, { transparent, frame: frameOf(project) })]);
            break;
          default:
            throw new ToolError("«path» tiene que acabar en .png, .jpg, .webp, .pdf o .svg.");
        }
      } catch (error) {
        throw error instanceof ToolError ? error : new ToolError("No se pudo exportar. Prueba con una «scale» menor.");
      }
      const pages = extension === "pdf" && projects.length > 1 ? ` (${projects.length} páginas)` : "";
      return `Exportado: ${await writeExport(path, file)}${pages}`;
    },
  },
];

function orNullFolder() {
  return { ...FOLDER, type: ["string", "null"], description: `${FOLDER.description}. null = fuera de carpetas` };
}
