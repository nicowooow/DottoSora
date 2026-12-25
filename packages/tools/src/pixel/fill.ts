// Bote de pintura de Pixel Art.
import type { Tool } from "../tool";
import { patternCells } from "./brush";
import { cellAt, fillFrom, type PixelDoc } from "./doc";

export function createPixelFillTool(): Tool<PixelDoc> {
  return {
    cursor: "crosshair",
    down(e, host) {
      const { color, contiguous, pattern } = host.style();
      host.commit(fillFrom(host.doc(), cellAt(e.point), color, contiguous, (cells) =>
        patternCells(cells, pattern),
      ));
    },
  };
}
