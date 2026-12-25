// Bote de pintura de Pixel Art.
import type { Tool } from "../tool";
import { cellAt, fillFrom, type PixelDoc } from "./doc";

export function createPixelFillTool(): Tool<PixelDoc> {
  return {
    cursor: "crosshair",
    down(e, host) {
      const { color, contiguous } = host.style();
      host.commit(fillFrom(host.doc(), cellAt(e.point), color, contiguous));
    },
  };
}
