// Estilo común de las guías (selección, lazo, nodos).
import type { Point, Rect } from "@dottosora/core";

const COLOR = "#5fe6f0";

/** Línea discontinua del mismo grosor en pantalla con cualquier zoom */
function dashed(ctx: CanvasRenderingContext2D, scale: number, path: () => void) {
  ctx.save();
  ctx.strokeStyle = COLOR;
  ctx.lineWidth = 1.5 / scale;
  ctx.setLineDash([5 / scale, 4 / scale]);
  ctx.beginPath();
  path();
  ctx.stroke();
  ctx.restore();
}

export function drawMarquee(ctx: CanvasRenderingContext2D, scale: number, r: Rect) {
  dashed(ctx, scale, () => ctx.rect(r.x, r.y, r.width, r.height));
}

/** Línea de lado a lado: algo está alineado ahí */
export function drawGuide(ctx: CanvasRenderingContext2D, scale: number, axis: "x" | "y", at: number) {
  const far = 1e5;
  ctx.save();
  ctx.strokeStyle = "#ffb547";
  ctx.lineWidth = 1 / scale;
  ctx.beginPath();
  if (axis === "x") {
    ctx.moveTo(at, -far);
    ctx.lineTo(at, far);
  } else {
    ctx.moveTo(-far, at);
    ctx.lineTo(far, at);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawLasso(ctx: CanvasRenderingContext2D, scale: number, points: Point[]) {
  dashed(ctx, scale, () => {
    points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
  });
}

/** Círculo para girar la selección */
export function drawRotateHandle(ctx: CanvasRenderingContext2D, scale: number, p: Point) {
  ctx.save();
  ctx.fillStyle = "#050b1a";
  ctx.strokeStyle = COLOR;
  ctx.lineWidth = 1.5 / scale;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5 / scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Cuadradito de un nodo o tirador. active = el elegido, relleno */
export function drawHandle(
  ctx: CanvasRenderingContext2D,
  scale: number,
  p: Point,
  active = false,
) {
  const side = 8 / scale;
  ctx.save();
  ctx.fillStyle = active ? COLOR : "#050b1a";
  ctx.strokeStyle = COLOR;
  ctx.lineWidth = 1.5 / scale;
  ctx.fillRect(p.x - side / 2, p.y - side / 2, side, side);
  ctx.strokeRect(p.x - side / 2, p.y - side / 2, side, side);
  ctx.restore();
}
