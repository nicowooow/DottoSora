// Herramientas de Canvas y Vectorial, por id. Trabajan sobre una capa; el
// cuentagotas no está aquí porque mira todas (layered-editors.ts).
import type { Size } from "@dottosora/core";
import { createHandTool } from "../shared/hand";
import type { Tool } from "../tool";
import { createBezierTool } from "./bezier";
import { createElementEraserTool } from "./element-eraser";
import type { SceneDoc } from "./elements";
import { createFillTool } from "./fill";
import { createFreehandTool } from "./freehand";
import { createNodesTool } from "./nodes";
import type { Selection } from "./objects";
import type { Seen } from "./region";
import { createSelectionTool } from "./selection";
import { createShapeTool } from "./shape";
import { createTextTool } from "./text";

/**
 * eraser: "stroke" borra a trozos (Canvas) · "element" borra enteros (Vectorial)
 * sheet: tamaño de la hoja; null = infinita
 * seen: el dibujo entero, para el bote de pintura
 */
export function createSceneTools(
  eraser: "stroke" | "element",
  sheet: Size | null,
  selection: Selection,
  seen: () => Seen,
): Record<string, Tool<SceneDoc>> {
  return {
    select: createSelectionTool("rect", selection, sheet),
    lasso: createSelectionTool("lasso", selection, sheet),
    hand: createHandTool(),
    pencil: createFreehandTool(sheet),
    pen: createFreehandTool(sheet),
    brush: createFreehandTool(sheet),
    highlighter: createFreehandTool(sheet),
    eraser:
      eraser === "stroke" ? createFreehandTool(sheet, { erase: true }) : createElementEraserTool(),
    fill: createFillTool(sheet, seen),
    line: createShapeTool("line"),
    rect: createShapeTool("rect"),
    ellipse: createShapeTool("ellipse"),
    polygon: createShapeTool("polygon"),
    text: createTextTool(),
    bezier: createBezierTool(),
    nodes: createNodesTool(),
  };
}
