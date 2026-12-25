// Trazos a mano alzada con perfect-freehand.
//
// perfect-freehand NO dibuja: recibe los puntos por donde pasó el ratón/lápiz
// y devuelve el CONTORNO del trazo (un polígono con grosor variable según
// la velocidad y la presión). Aquí lo convertimos en un Path2D para pintarlo.
import { getStroke, type StrokeOptions } from "perfect-freehand";
import type { Color, Point } from "@dottosora/core";
import { centerLine } from "./center-line";
import { grainPattern } from "./grain";
import { strokeLayers, type BrushType } from "./brushes";
import { drawStamped, type StampBrush } from "./tips";

export type Stroke = {
  points: Point[];
  color: Color;
  /** Grosor base del trazo en px */
  size: number;
  /** 0–1. Sin valor = opaco (el resaltador usa menos) */
  opacity?: number;
  /** 0–1. Textura de lápiz; sin valor = tinta lisa */
  grain?: number;
  /** Tipo de pincel; sin valor = tinta */
  brush?: BrushType;
  /** Con brush "stamp": qué punta */
  stamp?: StampBrush;
  /** Tacto de este trazo; lo que falte sale de defaultStrokeOptions */
  feel?: StrokeFeel;
  /** Extremos cortados con la goma: ahí no hay punta fina */
  cut?: { start?: boolean; end?: boolean };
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
function taperOptions({ points, size, feel, cut }: Stroke): StrokeOptions {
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
  return {
    ...(!cut?.start && { start: { taper: taper * 0.6 } }),
    ...(!cut?.end && { end: { taper } }),
  };
}

/** Contorno del trazo: polígono [[x, y], ...] */
export function strokeOutline(stroke: Stroke): number[][] {
  const { points, size } = stroke;
  const options = { ...defaultStrokeOptions, ...stroke.feel, ...taperOptions(stroke), size };
  // Con ratón, la presión sale de createSpeedPressure. Los trazos guardados
  // antes no la tienen: siguen con la simulada y no cambian de aspecto
  if (points.every((p) => p.pressure === undefined)) {
    return getStroke(points, { ...options, simulatePressure: true });
  }
  return getStroke(centerLine(points, options.streamline ?? 0, size), {
    ...options,
    streamline: 0, // ya suavizado, en center-line.ts
    simulatePressure: false,
  });
}

/** Con qué se rellena: color liso o con textura */
const strokeFill = ({ color, grain, brush }: Stroke): string | CanvasPattern =>
  (brush === "chalk" && grainPattern(color, 1, true)) ||
  (grain && grainPattern(color, grain)) ||
  color;

type PaintLayer = { path: Path2D; alpha: number; lineWidth?: number };

// Calcular un trazo es caro. Como no se modifican (se crean nuevos), vale
// mientras exista ese mismo objeto
const painted = new WeakMap<Stroke, PaintLayer[]>();
function layersOf(stroke: Stroke) {
  let layers = painted.get(stroke);
  if (!layers) {
    layers = strokeLayers(stroke).map(({ d, ...rest }) => ({ ...rest, path: new Path2D(d) }));
    painted.set(stroke, layers);
  }
  return layers;
}

/** Pinta un trazo en el canvas */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  if (stroke.brush === "stamp" && drawStamped(ctx, stroke)) return;
  ctx.save();
  const opacity = ctx.globalAlpha * (stroke.opacity ?? 1);
  ctx.fillStyle = ctx.strokeStyle = strokeFill(stroke);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const { path, alpha, lineWidth } of layersOf(stroke)) {
    ctx.globalAlpha = opacity * alpha;
    if (lineWidth === undefined) ctx.fill(path);
    else {
      ctx.lineWidth = lineWidth;
      ctx.stroke(path);
    }
  }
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
