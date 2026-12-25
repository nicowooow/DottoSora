// Herramientas de Canvas y Vectorial, por id.
import { createEyedropperTool } from "../shared/eyedropper";
import { createHandTool } from "../shared/hand";
import type { Tool } from "../tool";
import { createBezierTool } from "./bezier";
import { createElementEraserTool } from "./element-eraser";
import { elementColor, topElementAt, type SceneDoc } from "./elements";
import { createFillTool } from "./fill";
import { createFreehandTool } from "./freehand";
import { createNodesTool } from "./nodes";
import { createSelectionTool } from "./selection";
import { createShapeTool } from "./shape";
import { createTextTool } from "./text";

/** eraser: "stroke" borra a trozos (Canvas) · "element" borra enteros (Vectorial) */
export function createSceneTools(eraser: "stroke" | "element"): Record<string, Tool<SceneDoc>> {
  return {
    select: createSelectionTool("rect"),
    lasso: createSelectionTool("lasso"),
    hand: createHandTool(),
    pencil: createFreehandTool(),
    pen: createFreehandTool(),
    brush: createFreehandTool(),
    highlighter: createFreehandTool(),
    eraser:
      eraser === "stroke" ? createFreehandTool({ erase: true }) : createElementEraserTool(),
    fill: createFillTool(),
    eyedropper: createEyedropperTool((doc, point, scale) => {
      const hit = topElementAt(doc, point, 4 / scale, false);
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
