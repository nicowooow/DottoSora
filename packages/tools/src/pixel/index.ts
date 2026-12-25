// Herramientas de Pixel Art, por id. Trabajan sobre una capa; el cuentagotas
// no está aquí porque mira todas (layered-editors.ts).
import type { Color } from "@dottosora/core";
import { createHandTool } from "../shared/hand";
import { drawCellsEdge, withEraserRing } from "../shared/eraser-ring";
import type { Tool } from "../tool";
import { brushCells } from "./brush";
import { cellAt, type PixelDoc } from "./doc";
import { createPixelFillTool } from "./fill";
import { createPixelFreehandTool } from "./freehand";
import type { Marks } from "./marks";
import { createPixelSelectionTool } from "./selection";
import { createShadeTool } from "./shade";
import { createPixelShapeTool } from "./shape";

/** limit: el color más parecido que permite la paleta del dibujo */
export function createPixelTools(
  marks: Marks,
  limit: (color: Color) => Color,
): Record<string, Tool<PixelDoc>> {
  return {
    select: createPixelSelectionTool("rect", marks),
    lasso: createPixelSelectionTool("lasso", marks),
    hand: createHandTool(),
    pencil: createPixelFreehandTool("pencil"),
    eraser: withEraserRing(createPixelFreehandTool("eraser"), (ctx, scale, at, host) =>
      drawCellsEdge(ctx, scale, brushCells([cellAt(at.point)], host.style(), host.doc()))),
    shade: createShadeTool(limit),
    fill: createPixelFillTool(),
    line: createPixelShapeTool("line"),
    rect: createPixelShapeTool("rect"),
    ellipse: createPixelShapeTool("ellipse"),
  };
}
