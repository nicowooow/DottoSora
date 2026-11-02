// Trazos a mano alzada con perfect-freehand.
//
// perfect-freehand NO dibuja: recibe los puntos por donde pasó el ratón/lápiz
// y devuelve el CONTORNO del trazo (un polígono con grosor variable según
// la velocidad y la presión). Aquí lo convertimos en un Path2D para pintarlo.
import { getStroke, type StrokeOptions } from "perfect-freehand";
import type { Color, Point } from "@dottosora/core";

export type Stroke = {
  points: Point[];
  color: Color;
  /** Grosor base del trazo en px */
  size: number;
};

/** Ajustes por defecto del "pincel". Cambia estos valores para otro tacto. */
export const defaultStrokeOptions: StrokeOptions = {
  thinning: 0.5, // cuánto adelgaza con la velocidad (0 = grosor fijo)
  smoothing: 0.5, // suavizado del contorno
  streamline: 0.5, // suavizado de la línea (quita el temblor de la mano)
};

/** Contorno del trazo → Path2D listo para ctx.fill() */
export function strokeToPath(stroke: Stroke, options: StrokeOptions = {}): Path2D {
  const outline = getStroke(stroke.points, {
    ...defaultStrokeOptions,
    ...options,
    size: stroke.size,
    // Si los puntos no traen presión (ratón), la simula según la velocidad
    simulatePressure: stroke.points.every((p) => p.pressure === undefined),
  });
  return new Path2D(outlineToSvgPath(outline));
}

/** Pinta un trazo en el canvas */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  options?: StrokeOptions,
): void {
  ctx.fillStyle = stroke.color;
  ctx.fill(strokeToPath(stroke, options));
}

/**
 * Convierte el polígono [[x,y], ...] en un path SVG ("M ... Q ... Z")
 * con curvas cuadráticas, para que el borde se vea suave.
 * (Es la función que recomienda la documentación de perfect-freehand.)
 */
export function outlineToSvgPath(outline: number[][]): string {
  if (outline.length === 0) return "";

  const d = outline.reduce<(string | number)[]>(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...outline[0], "Q"],
  );

  d.push("Z");
  return d.join(" ");
}
