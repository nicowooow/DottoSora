// Cuentagotas. Cada modo dice cómo saber el color de un punto (colorAt).
import type { Color, Point } from "@dottosora/core";
import type { Tool, ToolHost, ToolPointer } from "../tool";

export function createEyedropperTool<Doc>(
  colorAt: (doc: Doc, point: Point, scale: number) => Color | null,
): Tool<Doc> {
  const pick = (e: ToolPointer, host: ToolHost<Doc>) => {
    const color = colorAt(host.doc(), e.point, e.scale);
    if (color && color !== "transparent") host.pickColor(color);
  };
  return {
    cursor: "crosshair",
    down: pick,
    move: (e, host, pressed) => {
      if (pressed) pick(e, host);
    },
    up(_, host) {
      if (host.style().returnToPrevious) host.done();
    },
  };
}
