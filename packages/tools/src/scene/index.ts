// Herramientas de Canvas y Vectorial, por id. Trabajan sobre una capa; el
// cuentagotas no está aquí porque mira todas (layered-editors.ts).
import type { Size } from "@dottosora/core";
import { createHandTool } from "../shared/hand";
import { drawRing, withEraserRing } from "../shared/eraser-ring";
import type { Tool } from "../tool";
import { createBezierTool } from "./bezier";
import { createCutEraserTool } from "./cut-eraser";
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

/** La goma, según su ajuste. No cambia a mitad de un gesto */
function createEraserTool(byPath: Tool<SceneDoc>): Tool<SceneDoc> {
  const whole = createElementEraserTool();
  let active = whole;
  return {
    cursor: "crosshair",
    down(e, host) {
      active = host.style().eraseBy === "path" ? byPath : whole;
      active.down?.(e, host);
    },
    move: (e, host, pressed) => active.move?.(e, host, pressed),
    up: (e, host) => active.up?.(e, host),
    cancel: (host) => active.cancel?.(host) ?? false,
    leave: (host) => active.leave?.(host),
  };
}

/**
 * eraser: al borrar por donde pasa, "stroke" tapa (Canvas) · "element" corta (Vectorial)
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
    eraser: withEraserRing(
      createEraserTool(eraser === "stroke" ? createFreehandTool(sheet, { erase: true }) : createCutEraserTool()),
      (ctx, scale, at, host) => {
        const { size, eraseBy } = host.style();
        const exact = eraser === "stroke" && eraseBy === "path";
        drawRing(ctx, scale, at, exact ? size / 2 : eraserReach(size, scale));
      },
    ),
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
