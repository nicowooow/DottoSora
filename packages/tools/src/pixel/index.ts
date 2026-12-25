// Herramientas de Pixel Art, por id.
import { createEyedropperTool } from "../shared/eyedropper";
import { createHandTool } from "../shared/hand";
import type { Tool } from "../tool";
import { cellAt, getCell, type PixelDoc } from "./doc";
import { createPixelFillTool } from "./fill";
import { createPixelFreehandTool } from "./freehand";
import { createPixelSelectionTool } from "./selection";
import { createPixelShapeTool } from "./shape";

export function createPixelTools(): Record<string, Tool<PixelDoc>> {
  return {
    select: createPixelSelectionTool("rect"),
    lasso: createPixelSelectionTool("lasso"),
    hand: createHandTool(),
    pencil: createPixelFreehandTool("pencil"),
    eraser: createPixelFreehandTool("eraser"),
    fill: createPixelFillTool(),
    eyedropper: createEyedropperTool((doc, point) => getCell(doc, cellAt(point)) ?? doc.background),
    line: createPixelShapeTool("line"),
    rect: createPixelShapeTool("rect"),
    ellipse: createPixelShapeTool("ellipse"),
  };
}
