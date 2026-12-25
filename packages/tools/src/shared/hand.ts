// Mano: arrastra la vista. No cambia el dibujo, por eso vale para cualquier modo.
import type { Point } from "@dottosora/core";
import type { Tool } from "../tool";

export function createHandTool<Doc>(): Tool<Doc> {
  let last: Point | null = null;
  return {
    cursor: "grab",
    down(e) {
      last = e.screen;
    },
    move(e, host) {
      if (!last) return;
      host.pan(e.screen.x - last.x, e.screen.y - last.y);
      last = e.screen;
    },
    up() {
      last = null;
    },
    cancel() {
      const active = last !== null;
      last = null;
      return active;
    },
  };
}
