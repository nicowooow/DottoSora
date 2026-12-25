// Formas vectoriales.
//
// Una forma vectorial se guarda como DATOS (posición, tamaño, color...),
// no como píxeles. Por eso se puede mover, escalar o editar sin perder calidad.
// Cada forma se convierte a un path SVG ("d"), que sirve tanto para pintarla
// en <canvas> (Path2D) como para exportarla a un archivo .svg.
import { boundsOf, type Color, type Point, type Rect } from "@dottosora/core";

export type Gradient = {
  type: "linear" | "radial";
  color: Color;
  /** En grados: 0 = de izquierda a derecha, 90 = de arriba abajo. Solo linear */
  angle: number;
};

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
  /** Degradado: de fill a este color */
  gradient?: Gradient;
};

/** Punto de una curva con sus tiradores (null = esquina recta) */
export type BezierNode = { point: Point; in: Point | null; out: Point | null };

export type Shape = ShapeStyle &
  (
    | { type: "rect"; x: number; y: number; width: number; height: number; radius?: number }
    | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number }
    | { type: "line"; from: Point; to: Point; arrow?: "end" | "both" }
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
      return lineToSvgPath(shape);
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

/** Largo de la punta de flecha. Mide lo mismo de ancho */
export const arrowSize = (strokeWidth: number) => strokeWidth * 3 + 6;

type Line = Extract<Shape, { type: "line" }>;

/** Puntas de flecha que lleva: desde dónde y hacia dónde apuntan */
function arrowsOf({ arrow, from, to, strokeWidth }: Line) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (!arrow || length === 0) return [];
  const x = (to.x - from.x) / length, y = (to.y - from.y) / length;
  // En una línea muy corta, dos puntas no caben enteras
  const size = Math.min(arrowSize(strokeWidth), arrow === "both" ? length / 2 : length);
  const end = { tip: to, x, y, size };
  return arrow === "both" ? [end, { tip: from, x: -x, y: -y, size }] : [end];
}

/** La línea acaba donde empieza la flecha: si no, asomaría por la punta */
function lineToSvgPath(line: Line): string {
  const [end, start] = arrowsOf(line);
  const cut = (p: Point, arrow: typeof end | undefined) =>
    arrow ? { x: p.x - arrow.x * arrow.size * 0.9, y: p.y - arrow.y * arrow.size * 0.9 } : p;
  const from = cut(line.from, start), to = cut(line.to, end);
  return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
}

/** Triángulos de las puntas de flecha ("" = no lleva) */
export function arrowsToSvgPath(shape: Shape): string {
  if (shape.type !== "line") return "";
  return arrowsOf(shape)
    .map(({ tip, x, y, size }) => {
      const bx = tip.x - x * size, by = tip.y - y * size, half = size / 2;
      return `M ${tip.x} ${tip.y} L ${bx - y * half} ${by + x * half} L ${bx + y * half} ${by - x * half} Z`;
    })
    .join(" ");
}

/** Línea en la que cambia el color. En "radial": del centro al borde */
export function gradientLine(shape: Shape): { from: Point; to: Point } | null {
  const box = boxOf(shape);
  if (!shape.gradient || !box) return null;
  const { x, y, width, height } = box;
  const center = { x: x + width / 2, y: y + height / 2 };
  if (shape.gradient.type === "radial") {
    return { from: center, to: { x: center.x + Math.max(width, height) / 2, y: center.y } };
  }
  const angle = (shape.gradient.angle * Math.PI) / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const half = (Math.abs(width * cos) + Math.abs(height * sin)) / 2;
  return {
    from: { x: center.x - cos * half, y: center.y - sin * half },
    to: { x: center.x + cos * half, y: center.y + sin * half },
  };
}

function boxOf(shape: Shape): Rect | null {
  if (shape.type === "rect") return shape;
  if (shape.type === "ellipse") {
    const { cx, cy, rx, ry } = shape;
    return { x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2 };
  }
  return shape.type === "bezier" ? boundsOf(shape.nodes.map((n) => n.point)) : null;
}

function fillStyle(ctx: CanvasRenderingContext2D, shape: Shape, fill: Color) {
  const line = gradientLine(shape);
  if (!line || !shape.gradient) return fill;
  const { from, to } = line;
  const gradient =
    shape.gradient.type === "radial"
      ? ctx.createRadialGradient(from.x, from.y, 0, from.x, from.y, to.x - from.x)
      : ctx.createLinearGradient(from.x, from.y, to.x, to.y);
  gradient.addColorStop(0, fill);
  gradient.addColorStop(1, shape.gradient.color);
  return gradient;
}

/** Rayas y huecos, en px. null = línea continua */
export function dashOf({ dash, strokeWidth }: ShapeStyle): number[] | null {
  if (dash === "dashed") return [strokeWidth * 3, strokeWidth * 2.5];
  // Raya de largo 0 + punta redonda = un punto
  if (dash === "dotted") return [0, strokeWidth * 2];
  return null;
}

/** Pinta una forma en el canvas */
export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const path = new Path2D(shapeToSvgPath(shape));
  ctx.save();
  ctx.globalAlpha *= shape.opacity ?? 1;

  if (shape.fill) {
    ctx.fillStyle = fillStyle(ctx, shape, shape.fill);
    ctx.fill(path);
  }
  if (shape.stroke && shape.strokeWidth > 0) {
    ctx.strokeStyle = shape.stroke;
    ctx.lineWidth = shape.strokeWidth;
    if (shape.round) ctx.lineCap = ctx.lineJoin = "round";
    if (shape.dash === "dotted") ctx.lineCap = "round";
    ctx.setLineDash(dashOf(shape) ?? []);
    ctx.stroke(path);
    const arrows = arrowsToSvgPath(shape);
    if (arrows) {
      ctx.fillStyle = shape.stroke;
      ctx.fill(new Path2D(arrows));
    }
  }
  ctx.restore();
}
