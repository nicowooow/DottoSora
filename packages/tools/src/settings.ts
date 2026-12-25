// Ajustes de las herramientas: qué se puede ajustar, qué usa cada una
// y con qué valores empieza. Cómo se ve cada control lo decide la web.
import type { Color } from "@dottosora/core";

/** Letras disponibles (las mismas que carga la web en global.css) */
export const TEXT_FONTS = ["VictorMono", "Monocraft", "Silkscreen", "DotGothic16"];

export type ToolSettings = {
  /** Grosor, en px del dibujo (celdas en Pixel Art) */
  size: number;
  /** 0–1 */
  opacity: number;
  // --- mano alzada (0–1) ---
  thinning: number;
  /** Puntas finas al empezar y terminar */
  taper: number;
  smoothing: number;
  streamline: number;
  /** Grueso al bajar, fino al subir */
  calligraphy: number;
  /** Textura de grafito */
  grain: number;
  // --- formas ---
  shapeMode: "outline" | "fill" | "both";
  /** Solo con shapeMode "both"; si no, se usa el color activo */
  fillColor: Color;
  dash: "solid" | "dashed" | "dotted";
  /** Puntas y uniones redondeadas */
  round: boolean;
  /** Radio de las esquinas del rectángulo */
  radius: number;
  // --- texto ---
  fontSize: number;
  font: string;
  // --- relleno ---
  /** area = la zona cerrada donde se pulsa · fill = el elemento entero */
  fillTarget: "area" | "fill" | "stroke" | "background";
  /** Con "area": huecos de hasta estos px cuentan como cerrados */
  gap: number;
  /** Pixel Art: solo la zona conectada, o todas las celdas de ese color */
  contiguous: boolean;
  // --- selección ---
  /** true = solo lo que quede entero dentro de la zona */
  contain: boolean;
  /** Arrastrar deja el original y mueve una copia */
  copy: boolean;
  /** Escalar sin deformar */
  keepRatio: boolean;
  // --- nodos ---
  /** Mover un tirador mueve también el opuesto */
  symmetric: boolean;
  // --- Pixel Art ---
  tip: "square" | "round";
  mirror: "none" | "x" | "y" | "both";
  // --- cuentagotas ---
  returnToPrevious: boolean;
};

export const DEFAULTS: ToolSettings = {
  size: 4,
  opacity: 1,
  thinning: 0.5,
  taper: 0,
  calligraphy: 0,
  grain: 0,
  smoothing: 0.5,
  streamline: 0.5,
  shapeMode: "outline",
  fillColor: "#1f5c8f",
  dash: "solid",
  round: false,
  radius: 0,
  fontSize: 32,
  font: TEXT_FONTS[0],
  fillTarget: "area",
  gap: 24,
  contiguous: true,
  contain: false,
  copy: false,
  keepRatio: true,
  symmetric: true,
  tip: "square",
  mirror: "none",
  returnToPrevious: false,
};

export type ToolSetup = {
  /** Ajustes que usa, en el orden del panel */
  keys: (keyof ToolSettings)[];
  initial: ToolSettings;
};

const setup = (
  keys: (keyof ToolSettings)[],
  initial: Partial<ToolSettings> = {},
): ToolSetup => ({ keys, initial: { ...DEFAULTS, ...initial } });

const FREEHAND: (keyof ToolSettings)[] = ["size", "opacity", "thinning", "taper", "smoothing", "streamline"];
const SHAPE: (keyof ToolSettings)[] = ["shapeMode", "fillColor", "size", "opacity", "dash"];

/**
 * Canvas y Vectorial. Los pinceles son la misma herramienta con otro carácter:
 *   lápiz = textura de grafito · bolígrafo = línea pareja y limpia
 *   pincel = caligráfico · resaltador = ancho y transparente
 */
export const sceneSetups = (eraser: "stroke" | "element"): Record<string, ToolSetup> => ({
  select: setup(["keepRatio", "contain", "copy"]),
  lasso: setup(["keepRatio", "contain", "copy"]),
  hand: setup([]),
  pencil: setup(["grain", ...FREEHAND], {
    size: 4,
    opacity: 0.9,
    grain: 0.8,
    thinning: 0.6,
    taper: 0.5,
    streamline: 0.4,
  }),
  pen: setup(["size", "opacity", "smoothing", "streamline"], {
    size: 3,
    thinning: 0,
    streamline: 0.6,
  }),
  brush: setup(["calligraphy", ...FREEHAND], {
    size: 14,
    calligraphy: 0.8,
    thinning: 0.85,
    taper: 0.6,
  }),
  highlighter: setup(FREEHAND, { size: 24, opacity: 0.35, thinning: 0 }),
  eraser: setup(eraser === "stroke" ? ["size", "opacity", "streamline"] : ["size"], {
    size: 16,
    thinning: 0,
  }),
  fill: setup(["fillTarget", "gap"]),
  eyedropper: setup(["returnToPrevious"]),
  line: setup(["size", "opacity", "dash", "round"]),
  rect: setup([...SHAPE, "radius"]),
  ellipse: setup(SHAPE),
  text: setup(["font", "fontSize", "opacity"]),
  bezier: setup([...SHAPE, "round"]),
  nodes: setup(["symmetric"]),
});

export const pixelSetups = (): Record<string, ToolSetup> => ({
  select: setup(["copy"]),
  lasso: setup(["copy"]),
  hand: setup([]),
  pencil: setup(["size", "tip", "mirror"], { size: 1 }),
  eraser: setup(["size", "tip", "mirror"], { size: 1 }),
  fill: setup(["contiguous"]),
  eyedropper: setup(["returnToPrevious"]),
  line: setup(["size", "tip", "mirror"], { size: 1 }),
  rect: setup(["shapeMode", "size", "tip", "mirror"], { size: 1 }),
  ellipse: setup(["shapeMode", "size", "tip", "mirror"], { size: 1 }),
});
