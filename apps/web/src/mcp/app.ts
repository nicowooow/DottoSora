// Lo que las herramientas del MCP necesitan de la app: el proyecto y el dibujo abierto.
// Lo rellenan McpHost (el proyecto) y DrawingWorkspace (su editor).
import type { Editor, Layers } from "@dottosora/tools";
import type { Project } from "@/project/types";
import { navigate } from "@router/router";

/** Un fallo que la IA puede leer y arreglar */
export class ToolError extends Error {}

type App = {
  project: Project | null;
  unsaved: boolean;
  openProject: (project: Project) => void;
  save: () => Promise<void>;
};
type OpenDrawing = { id: string; editor: Editor; layers: Layers };

let app: App | null = null;
let drawing: OpenDrawing | null = null;

export const setApp = (next: App | null) => {
  app = next;
};
export const setOpenDrawing = (next: OpenDrawing | null) => {
  drawing = next;
};

/** Espera a que React aplique un cambio */
async function until(ready: () => boolean, problem: string) {
  const end = Date.now() + 5000;
  while (!ready()) {
    if (Date.now() > end) throw new ToolError(problem);
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
}

export function getApp(): App {
  if (!app) throw new ToolError("La app todavía se está abriendo. Vuelve a intentarlo.");
  return app;
}

/** El dibujo abierto, en pantalla. Si no se está viendo, va a él */
export async function getDrawing() {
  const { project } = getApp();
  if (!project) {
    throw new ToolError("No hay ningún dibujo abierto. Usa open_drawing o create_drawing.");
  }
  navigate(`/${project.mode}`);
  await until(() => drawing?.id === project.id, "El dibujo no se abrió.");
  const { editor, layers } = drawing!;
  const current = (): Project => ({
    ...getApp().project!,
    // Del editor, y no del proyecto: lo recién dibujado tarda un momento en llegar
    ...({ layers: layers.contents(), content: undefined } as Partial<Project>),
    sheet: { ...project.sheet, color: layers.state().background },
  }) as Project;
  return { editor, layers, project: current() };
}

export async function show(project: Project) {
  const { project: old, unsaved, openProject } = getApp();
  if (old?.id !== project.id) {
    if (unsaved) {
      throw new ToolError(
        `«${old?.name}» tiene cambios sin guardar. Guárdalo con save_drawing, o pregunta a la persona si quiere perderlos (tendría que cerrarlo ella).`,
      );
    }
    openProject(project);
    await until(() => getApp().project?.id === project.id, "El dibujo no se abrió.");
  }
  await getDrawing();
}

/** Después de cambiar el dibujo: guardar o mirar si hay cambios ya cuenta con ello */
export async function settled() {
  if (!drawing) return;
  const { layers } = drawing;
  await until(() => {
    const saved = getApp().project?.layers;
    return !saved || saved === layers.contents();
  }, "La app no aplicó el cambio.");
}
