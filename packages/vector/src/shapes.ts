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
};

export type Shape = ShapeStyle &
  (
    | { type: "rect"; x: number; y: number; width: number; height: number }
    | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number }
    | { type: "line"; from: Point; to: Point }
    | { type: "path"; d: string } // path SVG libre (pluma / bezier)
  );

/** Forma → atributo "d" de un <path> SVG */
export function shapeToSvgPath(shape: Shape): string {
  switch (shape.type) {
    case "rect": {
      const { x, y, width, height } = shape;
      return `M ${x} ${y} H ${x + width} V ${y + height} H ${x} Z`;
    }
    case "ellipse": {
      // Una elipse en SVG = dos arcos de media vuelta
      const { cx, cy, rx, ry } = shape;
      return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    case "line":
      return `M ${shape.from.x} ${shape.from.y} L ${shape.to.x} ${shape.to.y}`;
    case "path":
      return shape.d;
  }
}

/** Pinta una forma en el canvas */
export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const path = new Path2D(shapeToSvgPath(shape));

  if (shape.fill) {
    ctx.fillStyle = shape.fill;
    ctx.fill(path);
  }
  if (shape.stroke && shape.strokeWidth > 0) {
    ctx.strokeStyle = shape.stroke;
    ctx.lineWidth = shape.strokeWidth;
    ctx.stroke(path);
  }
}
