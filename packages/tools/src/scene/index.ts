// Herramientas de Canvas y Vectorial, por id. Trabajan sobre una capa; el
// cuentagotas no está aquí porque mira todas (layered-editors.ts).
import type { Size } from "@dottosora/core";
import { createHandTool } from "../shared/hand";
import { drawRing, withEraserRing } from "../shared/eraser-ring";
import type { Tool } from "../tool";
import { createBezierTool } from "./bezier";
import { createElementEraserTool, eraserReach } from "./element-eraser";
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
  const forms = eraser === "stroke" ? "brush" : "shape";
  return {
    select: createSelectionTool("rect", selection, sheet),
    lasso: createSelectionTool("lasso", selection, sheet),
    hand: createHandTool(),
    pencil: createFreehandTool(sheet, { forms }),
    pen: createFreehandTool(sheet, { forms }),
    brush: createFreehandTool(sheet, { forms }),
    highlighter: createFreehandTool(sheet, { forms }),
    eraser:
      eraser === "stroke"
        ? withEraserRing(createFreehandTool(sheet, { erase: true }), (ctx, scale, at, host) =>
            drawRing(ctx, scale, at, host.style().size / 2))
        : withEraserRing(createElementEraserTool(), (ctx, scale, at, host) =>
            drawRing(ctx, scale, at, eraserReach(host.style().size, scale))),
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
