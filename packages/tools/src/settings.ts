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
  smoothing: number;
  streamline: number;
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
  fillTarget: "fill" | "stroke";
  /** Pixel Art: solo la zona conectada, o todas las celdas de ese color */
  contiguous: boolean;
  // --- selección ---
  /** true = solo lo que quede entero dentro de la zona */
  contain: boolean;
  /** Arrastrar deja el original y mueve una copia */
  copy: boolean;
  // --- nodos ---
  /** Mover un tirador mueve también el opuesto */
  symmetric: boolean;
  // --- Pixel Art ---
  tip: "square" | "round";
  mirror: "none" | "x" | "y" | "both";
  // --- cuentagotas ---
  returnToPrevious: boolean;
};

const DEFAULTS: ToolSettings = {
  size: 4,
  opacity: 1,
  thinning: 0.5,
  smoothing: 0.5,
  streamline: 0.5,
  shapeMode: "outline",
  fillColor: "#1f5c8f",
  dash: "solid",
  round: false,
  radius: 0,
  fontSize: 32,
  font: TEXT_FONTS[0],
  fillTarget: "fill",
  contiguous: true,
  contain: false,
  copy: false,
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

const FREEHAND: (keyof ToolSettings)[] = ["size", "opacity", "thinning", "smoothing", "streamline"];
const SHAPE: (keyof ToolSettings)[] = ["shapeMode", "fillColor", "size", "opacity", "dash"];

/** Canvas y Vectorial. Lápiz, bolígrafo... solo se distinguen por estos valores */
export const sceneSetups = (eraser: "stroke" | "element"): Record<string, ToolSetup> => ({
  select: setup(["contain", "copy"]),
  lasso: setup(["contain", "copy"]),
  hand: setup([]),
  pencil: setup(FREEHAND, { size: 4, thinning: 0.3, streamline: 0.3 }),
  pen: setup(FREEHAND, { size: 5, thinning: 0, streamline: 0.6 }),
  brush: setup(FREEHAND, { size: 12, thinning: 0.7 }),
  highlighter: setup(FREEHAND, { size: 24, opacity: 0.35, thinning: 0 }),
  eraser: setup(eraser === "stroke" ? ["size", "opacity", "streamline"] : ["size"], {
    size: 16,
    thinning: 0,
  }),
  fill: setup(["fillTarget"]),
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
