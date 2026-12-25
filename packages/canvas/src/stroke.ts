// Trazos a mano alzada con perfect-freehand.
//
// perfect-freehand NO dibuja: recibe los puntos por donde pasó el ratón/lápiz
// y devuelve el CONTORNO del trazo (un polígono con grosor variable según
// la velocidad y la presión). Aquí lo convertimos en un Path2D para pintarlo.
import { getStroke, type StrokeOptions } from "perfect-freehand";
import type { Color, Point } from "@dottosora/core";
import { grainPattern } from "./grain";

export type Stroke = {
  points: Point[];
  color: Color;
  /** Grosor base del trazo en px */
  size: number;
  /** 0–1. Sin valor = opaco (el resaltador usa menos) */
  opacity?: number;
  /** 0–1. Textura de lápiz; sin valor = tinta lisa */
  grain?: number;
  /** Tacto de este trazo; lo que falte sale de defaultStrokeOptions */
  feel?: StrokeFeel;
};

/** Solo números: así el trazo se puede guardar en JSON */
export type StrokeFeel = Partial<
  Record<"thinning" | "smoothing" | "streamline" | "taper", number>
>;

/** Ajustes por defecto del "pincel". Cambia estos valores para otro tacto. */
export const defaultStrokeOptions: StrokeOptions = {
  thinning: 0.5, // cuánto adelgaza con la velocidad (0 = grosor fijo)
  smoothing: 0.5, // suavizado del contorno
  streamline: 0.5, // suavizado de la línea (quita el temblor de la mano)
  last: true, // llega hasta el último punto (si no, el trazo se queda corto)
};

/**
 * Puntas finas: el trazo empieza y termina afinándose, como al escribir.
 * amount: 0 = puntas redondas, 1 = lo más largas posible.
 */
function taperOptions({ points, size, feel }: Stroke): StrokeOptions {
  const amount = feel?.taper ?? 0;
  if (amount === 0) return {};
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  // Un punto (el de la i) no tiene puntas: desaparecería
  if (length < size * 1.5) return {};
  const taper = amount * Math.min(size * 8, length / 2);
  // La salida se afina más que la entrada
  return { start: { taper: taper * 0.6 }, end: { taper } };
}

/** Contorno del trazo → Path2D listo para ctx.fill() */
export function strokeToPath(stroke: Stroke, options: StrokeOptions = {}): Path2D {
  const outline = getStroke(stroke.points, {
    ...defaultStrokeOptions,
    ...stroke.feel,
    ...taperOptions(stroke),
    ...options,
    size: stroke.size,
    // Con ratón, la presión sale de createSpeedPressure. Los trazos guardados
    // antes no la tienen: siguen con la simulada y no cambian de aspecto
    simulatePressure: stroke.points.every((p) => p.pressure === undefined),
  });
  return new Path2D(outlineToSvgPath(outline));
}

/** Con qué se rellena: color liso o con textura */
export const strokeFill = ({ color, grain }: Stroke): string | CanvasPattern =>
  (grain && grainPattern(color, grain)) || color;

/** Pinta un trazo en el canvas */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  options?: StrokeOptions,
): void {
  ctx.save();
  ctx.globalAlpha *= stroke.opacity ?? 1;
  ctx.fillStyle = strokeFill(stroke);
  ctx.fill(strokeToPath(stroke, options));
  ctx.restore();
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
