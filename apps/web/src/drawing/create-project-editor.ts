// Crea el editor del modo del proyecto: qué herramientas, cómo se pinta
// y cómo encaja la hoja en la pantalla.
import type { Size } from "@dottosora/core";
import {
  createPixelEditor,
  createSceneEditor,
  drawLayers,
  drawPixels,
  drawScene,
  type Editor,
  type FormSuggestion,
  type Layers,
  type Objects,
  type PixelObjects,
  type TextRequest,
  type ToolStyle,
  type View,
} from "@dottosora/tools";
import { drawSheet, fitSheet, sheetSize } from "@/project/sheet";
import type { Project } from "@/project/types";
import { allowedColor } from "./allowed-color";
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
  onSuggest: (suggestion: FormSuggestion | null) => void;
  onToolDone: () => void;
  /** No se puede dibujar: capa oculta o bloqueada */
  onBlocked: (reason: string) => void;
};

/** Px de pantalla por celda al abrir un Pixel Art infinito */
const PIXEL_INFINITE_SCALE = 16;

export function createProjectEditor(
  project: Project,
  style: ToolStyle,
  { onChange, ...callbacks }: Callbacks,
): {
  editor: Editor;
  layers: Layers;
  objects: Objects | null;
  pixels: PixelObjects | null;
} {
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
    } else if (background !== "transparent") {
      // Ya es el fondo CSS, pero las capas que se mezclan necesitan verlo
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size.width, size.height);
    }
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    drawContent();
    ctx.restore();
  };

  // Un .json de fuera puede traer cualquier cosa
  const { view } = project;
  const start = view && view.width > 0 && view.height > 0 ? view : undefined;
  const common = { sheet, style, fit, start, ...callbacks };

  if (project.mode === "pixel-art") {
    // En Pixel Art no hay elementos sueltos, solo celdas
    return {
      objects: null,
      ...createPixelEditor(
        {
          ...common,
          doc: toPixelDoc(project),
          draw: (ctx, doc, view, size) =>
            drawInside(ctx, doc.background, view, size, () =>
              drawLayers(ctx, doc.layers, drawPixels),
            ),
          onChange: (doc) => onChange((p) => withPixelDoc(p, doc)),
        },
        (color) => allowedColor(project, color),
      ),
    };
  }
  return {
    pixels: null,
    ...createSceneEditor(
      {
        ...common,
        doc: toSceneDoc(project),
        draw: (ctx, doc, view, size) =>
          drawInside(ctx, doc.background, view, size, () =>
            drawLayers(ctx, doc.layers, drawScene),
          ),
        onChange: (doc) => onChange((p) => withSceneDoc(p, doc)),
      },
      project.mode === "canvas" ? "stroke" : "element",
    ),
  };
}
