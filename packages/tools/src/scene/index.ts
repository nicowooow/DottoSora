// Herramientas de Canvas y Vectorial, por id.
import type { Size } from "@dottosora/core";
import { createEyedropperTool } from "../shared/eyedropper";
import { createHandTool } from "../shared/hand";
import type { Tool } from "../tool";
import { createBezierTool } from "./bezier";
import { createElementEraserTool } from "./element-eraser";
import { elementColor, topElementAt, type SceneDoc } from "./elements";
import { createFillTool } from "./fill";
import { createFreehandTool } from "./freehand";
import { createNodesTool } from "./nodes";
import type { Selection } from "./objects";
import { createSelectionTool } from "./selection";
import { createShapeTool } from "./shape";
import { createTextTool } from "./text";

/**
 * eraser: "stroke" borra a trozos (Canvas) · "element" borra enteros (Vectorial)
 * sheet: tamaño de la hoja; null = infinita
 */
export function createSceneTools(
  eraser: "stroke" | "element",
  sheet: Size | null,
  selection: Selection,
): Record<string, Tool<SceneDoc>> {
  return {
    select: createSelectionTool("rect", selection),
    lasso: createSelectionTool("lasso", selection),
    hand: createHandTool(),
    pencil: createFreehandTool(),
    pen: createFreehandTool(),
    brush: createFreehandTool(),
    highlighter: createFreehandTool(),
    eraser:
      eraser === "stroke" ? createFreehandTool({ erase: true }) : createElementEraserTool(),
    fill: createFillTool(sheet),
    eyedropper: createEyedropperTool((doc, point, scale) => {
      const hit = topElementAt(doc, point, 4 / scale, { inside: false, locked: true });
      return hit ? elementColor(hit) : doc.background;
    }),
    line: createShapeTool("line"),
    rect: createShapeTool("rect"),
    ellipse: createShapeTool("ellipse"),
    text: createTextTool(),
    bezier: createBezierTool(),
    nodes: createNodesTool(),
  };
}
