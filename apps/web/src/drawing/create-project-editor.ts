// Crea el editor del modo del proyecto: qué herramientas, cómo se pinta
// y cómo encaja la hoja en la pantalla.
import type { Size } from "@dottosora/core";
import {
  createEditor,
  createObjects,
  createPixelTools,
  createSceneTools,
  drawPixels,
  drawScene,
  type Editor,
  type Objects,
  type Selection,
  type TextRequest,
  type ToolStyle,
  type View,
} from "@dottosora/tools";
import { drawSheet, fitSheet, sheetSize } from "@/project/sheet";
import type { Project } from "@/project/types";
import {
  toPixelDoc,
  toSceneDoc,
  withPixelDoc,
  withSceneDoc,
} from "./project-doc";

type Callbacks = {
  /** Recibe cómo cambiar el proyecto, no el proyecto: así no pisa un renombrado */
  onChange: (update: (project: Project) => Project) => void;
  onPickColor: (color: string) => void;
  onEditText: (request: TextRequest) => void;
  onToolDone: () => void;
};

/** Px de pantalla por celda al abrir un Pixel Art infinito */
const PIXEL_INFINITE_SCALE = 16;

export function createProjectEditor(
  project: Project,
  style: ToolStyle,
  { onChange, onPickColor, onEditText, onToolDone }: Callbacks,
): { editor: Editor; objects: Objects | null } {
  const sheet = sheetSize(project); // null = infinito

  const fit = (size: Size): View => {
    const rect = fitSheet(size.width, size.height, project);
    if (rect && sheet) {
      return { x: rect.x, y: rect.y, scale: rect.width / sheet.width };
    }
    const scale = project.mode === "pixel-art" ? PIXEL_INFINITE_SCALE : 1;
    return { x: size.width / 2, y: size.height / 2, scale };
  };

  /** Hoja + recorte (con hoja normal solo se pinta dentro) + zoom + dibujo */
  const drawInside = (
    ctx: CanvasRenderingContext2D,
    background: string,
    view: View,
    size: Size,
    drawContent: () => void,
  ) => {
    ctx.save();
    if (sheet) {
      const rect = {
        x: view.x,
        y: view.y,
        width: sheet.width * view.scale,
        height: sheet.height * view.scale,
      };
      drawSheet(ctx, rect, background, size);
      ctx.beginPath();
      ctx.rect(rect.x, rect.y, rect.width, rect.height);
      ctx.clip();
    }
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    drawContent();
    ctx.restore();
  };

  const common = { style, fit, onPickColor, onEditText, onToolDone };

  if (project.mode === "pixel-art") {
    const editor = createEditor({
      ...common,
      doc: toPixelDoc(project),
      tools: createPixelTools(),
      draw: (ctx, doc, view, size) =>
        drawInside(ctx, doc.background, view, size, () => drawPixels(ctx, doc)),
      onChange: (doc) => onChange((p) => withPixelDoc(p, doc)),
    });
    // En Pixel Art no hay elementos sueltos, solo celdas
    return { editor, objects: null };
  }
  const selection: Selection = { ids: new Set() };
  const editor = createEditor({
    ...common,
    doc: toSceneDoc(project),
    tools: createSceneTools(project.mode === "canvas" ? "stroke" : "element", sheet, selection),
    draw: (ctx, doc, view, size) =>
      drawInside(ctx, doc.background, view, size, () => drawScene(ctx, doc.elements)),
    onChange: (doc) => onChange((p) => withSceneDoc(p, doc)),
  });
  return { editor, objects: createObjects(editor, selection, sheet) };
}
