// Formas vectoriales.
//
// Una forma vectorial se guarda como DATOS (posición, tamaño, color...),
// no como píxeles. Por eso se puede mover, escalar o editar sin perder calidad.
// Cada forma se convierte a un path SVG ("d"), que sirve tanto para pintarla
// en <canvas> (Path2D) como para exportarla a un archivo .svg.
import type { Color, Point } from "@dottosora/core";

type ShapeStyle = {
  fill: Color | null; // null = sin relleno
  stroke: Color | null; // null = sin borde
  strokeWidth: number;
  // Opcionales: los dibujos guardados antes no los tienen
  /** 0–1. Sin valor = opaca */
  opacity?: number;
  /** Sin valor = línea continua */
  dash?: "dashed" | "dotted";
  /** Puntas y uniones redondeadas */
  round?: boolean;
};

/** Punto de una curva con sus tiradores (null = esquina recta) */
export type BezierNode = { point: Point; in: Point | null; out: Point | null };

export type Shape = ShapeStyle &
  (
    | { type: "rect"; x: number; y: number; width: number; height: number; radius?: number }
    | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number }
    | { type: "line"; from: Point; to: Point }
    | { type: "bezier"; nodes: BezierNode[]; closed: boolean } // pluma: se puede editar
    | { type: "path"; d: string } // path SVG libre
  );

/** Forma → atributo "d" de un <path> SVG */
export function shapeToSvgPath(shape: Shape): string {
  switch (shape.type) {
    case "rect": {
      const { x, y, width, height } = shape;
      // El radio no puede pasar de medio lado
      const r = Math.min(shape.radius ?? 0, width / 2, height / 2);
      if (r > 0) {
        const arc = (toX: number, toY: number) => `A ${r} ${r} 0 0 1 ${toX} ${toY}`;
        return [
          `M ${x + r} ${y} H ${x + width - r}`, arc(x + width, y + r),
          `V ${y + height - r}`, arc(x + width - r, y + height),
          `H ${x + r}`, arc(x, y + height - r),
          `V ${y + r}`, arc(x + r, y), "Z",
        ].join(" ");
      }
      return `M ${x} ${y} H ${x + width} V ${y + height} H ${x} Z`;
    }
    case "ellipse": {
      // Una elipse en SVG = dos arcos de media vuelta
      const { cx, cy, rx, ry } = shape;
      return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    case "line":
      return `M ${shape.from.x} ${shape.from.y} L ${shape.to.x} ${shape.to.y}`;
    case "bezier":
      return bezierToSvgPath(shape.nodes, shape.closed);
    case "path":
      return shape.d;
  }
}

function bezierToSvgPath(nodes: BezierNode[], closed: boolean): string {
  if (nodes.length === 0) return "";
  const xy = (p: Point) => `${p.x} ${p.y}`;
  // Sin tirador, el punto de control es el propio nodo: sale una recta
  const curve = (a: BezierNode, b: BezierNode) =>
    `C ${xy(a.out ?? a.point)} ${xy(b.in ?? b.point)} ${xy(b.point)}`;

  const parts = [`M ${xy(nodes[0].point)}`];
  for (let i = 1; i < nodes.length; i++) parts.push(curve(nodes[i - 1], nodes[i]));
  if (closed) parts.push(curve(nodes[nodes.length - 1], nodes[0]), "Z");
  return parts.join(" ");
}

/** Pinta una forma en el canvas */
export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const path = new Path2D(shapeToSvgPath(shape));
  ctx.save();
  ctx.globalAlpha *= shape.opacity ?? 1;

  if (shape.fill) {
    ctx.fillStyle = shape.fill;
    ctx.fill(path);
  }
  if (shape.stroke && shape.strokeWidth > 0) {
    ctx.strokeStyle = shape.stroke;
    const width = shape.strokeWidth;
    ctx.lineWidth = width;
    if (shape.round) ctx.lineCap = ctx.lineJoin = "round";
    if (shape.dash === "dashed") ctx.setLineDash([width * 3, width * 2.5]);
    if (shape.dash === "dotted") {
      ctx.lineCap = "round"; // raya de largo 0 + punta redonda = un punto
      ctx.setLineDash([0, width * 2]);
    }
    ctx.stroke(path);
  }
  ctx.restore();
}
