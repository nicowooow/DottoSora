// El borde de la goma alrededor del cursor: enseña qué va a borrar.
import type { Cell } from "@dottosora/pixel";
import type { Tool, ToolHost, ToolPointer } from "../tool";

/** Oscuro por fuera y claro por dentro: se ve sobre cualquier color */
function outline(ctx: CanvasRenderingContext2D, scale: number, path: () => void) {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.lineCap = "square";
  ctx.strokeStyle = "#050b1a";
  ctx.lineWidth = 3 / scale;
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1 / scale;
  ctx.stroke();
  ctx.restore();
}

export function drawRing(ctx: CanvasRenderingContext2D, scale: number, { point }: ToolPointer, radius: number) {
  // Más pequeño que 2 px de pantalla no se encontraría el cursor
  outline(ctx, scale, () => ctx.arc(point.x, point.y, Math.max(radius, 2 / scale), 0, Math.PI * 2));
}

/** Pixel Art: el borde de las celdas exactas */
export function drawCellsEdge(ctx: CanvasRenderingContext2D, scale: number, cells: Cell[]) {
  const all = new Set(cells.map((c) => `${c.x},${c.y}`));
  outline(ctx, scale, () => {
    for (const { x, y } of cells) {
      const edge = (nextX: number, nextY: number, x0: number, y0: number, x1: number, y1: number) => {
        if (all.has(`${nextX},${nextY}`)) return;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      };
      edge(x, y - 1, x, y, x + 1, y);
      edge(x, y + 1, x, y + 1, x + 1, y + 1);
      edge(x - 1, y, x, y, x, y + 1);
      edge(x + 1, y, x + 1, y, x + 1, y + 1);
    }
  });
}

/** La goma con su borde, que sustituye al cursor mientras está sobre el dibujo */
export function withEraserRing<Doc>(
  tool: Tool<Doc>,
  draw: (ctx: CanvasRenderingContext2D, scale: number, at: ToolPointer, host: ToolHost<Doc>) => void,
): Tool<Doc> {
  let at: ToolPointer | null = null;
  return {
    ...tool,
    get cursor() {
      return at ? "none" : tool.cursor;
    },
    down(e, host) {
      at = e;
      tool.down?.(e, host);
      host.redraw();
    },
    move(e, host, pressed) {
      at = e;
      tool.move?.(e, host, pressed);
      host.redraw();
    },
    out(host) {
      at = null;
      host.redraw();
    },
    leave(host) {
      at = null;
      tool.leave?.(host);
    },
    drawOverlay(ctx, scale, host) {
      if (at) draw(ctx, scale, at, host);
    },
  };
}
