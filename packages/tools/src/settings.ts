// Ajustes de las herramientas: qué se puede ajustar, qué usa cada una
// y con qué valores empieza. Cómo se ve cada control lo decide la web.
import type { BrushType } from "@dottosora/canvas";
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
  /** Cuánto cambia el grosor con la presión de un lápiz de verdad. Gana el mayor de este y thinning */
  pressure: number;
  /** Con lápiz: stroke = como con ratón (velocidad y caligrafía) · pressure = lo que se aprieta */
  widthBy: "stroke" | "pressure";
  /** Puntas finas al empezar y terminar */
  taper: number;
  smoothing: number;
  streamline: number;
  /** Grueso al bajar, fino al subir */
  calligraphy: number;
  /** Textura de grafito */
  grain: number;
  brushType: "ink" | BrushType;
  /** Punta propia (brushType "stamp"): su id. "" = ninguna elegida */
  stamp: string;
  /** Distancia entre estampas, en partes del grosor */
  spacing: number;
  /** La punta gira hacia donde va el trazo */
  follow: boolean;
  /** Convertir en círculo, flecha... lo que se dibuja a mano */
  forms: "off" | "ask" | "always";
  /** Ofrecer pasar a texto lo que parece escrito */
  writing: "off" | "ask";
  /** Goma: solo por donde pasa, o el elemento entero */
  eraseBy: "path" | "element";
  // --- formas ---
  shapeMode: "outline" | "fill" | "both";
  /** Solo con shapeMode "both"; si no, se usa el color activo */
  fillColor: Color;
  gradient: "none" | "linear" | "radial";
  gradientColor: Color;
  /** En grados */
  gradientAngle: number;
  dash: "solid" | "dashed" | "dotted";
  /** Puntas y uniones redondeadas */
  round: boolean;
  /** Radio de las esquinas del rectángulo */
  radius: number;
  /** Línea: puntas de flecha */
  arrow: "none" | "end" | "both";
  /** Polígono: lados (o puntas, si es estrella) */
  sides: number;
  /** 0 = polígono; más = estrella con las puntas más largas */
  starDepth: number;
  // --- texto ---
  fontSize: number;
  font: string;
  bold: boolean;
  italic: boolean;
  /** Lo escrito son fórmulas en LaTeX */
  latex: boolean;
  textAlign: "left" | "center" | "right";
  /** Al llegar a este ancho salta de línea. 0 = nunca */
  maxWidth: number;
  /** Alto de cada línea, en tamaños de letra */
  lineHeight: number;
  // --- sombra y brillo ---
  shadow: boolean;
  shadowColor: Color;
  shadowBlur: number;
  shadowX: number;
  shadowY: number;
  /** Como un neón */
  glow: boolean;
  glowColor: Color;
  glowBlur: number;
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
  /** Al mover, se pega a los bordes y centros de lo demás */
  snap: boolean;
  // --- nodos ---
  /** Mover un tirador mueve también el opuesto */
  symmetric: boolean;
  /** Lo dibujado se repite al otro lado */
  mirror: "none" | "x" | "y" | "both";
  // --- Pixel Art ---
  tip: "square" | "round";
  /** Punta propia: su id. "" = la de tip */
  customTip: string;
  /** Trama: qué celdas se pintan */
  pattern: "solid" | "checker" | "dots" | "lines";
  /** Lápiz de 1 celda: quita las esquinas dobles */
  pixelPerfect: boolean;
  shade: "light" | "dark";
  /** 0–1 */
  shadeAmount: number;
  // --- cuentagotas ---
  returnToPrevious: boolean;
};

export const DEFAULTS: ToolSettings = {
  size: 4,
  opacity: 1,
  thinning: 0.5,
  pressure: 0,
  widthBy: "pressure",
  eraseBy: "path",
  taper: 0,
  calligraphy: 0,
  grain: 0,
  brushType: "ink",
  stamp: "",
  spacing: 0.15,
  follow: false,
  forms: "ask",
  writing: "ask",
  smoothing: 0.5,
  streamline: 0.5,
  shapeMode: "outline",
  fillColor: "#1f5c8f",
  gradient: "none",
  gradientColor: "#ffb547",
  gradientAngle: 90,
  dash: "solid",
  round: false,
  radius: 0,
  arrow: "none",
  sides: 5,
  starDepth: 0.5,
  fontSize: 32,
  font: TEXT_FONTS[0],
  bold: false,
  italic: false,
  latex: false,
  textAlign: "left",
  maxWidth: 0,
  lineHeight: 1.2,
  shadow: false,
  shadowColor: "#000000",
  shadowBlur: 12,
  shadowX: 6,
  shadowY: 6,
  glow: false,
  glowColor: "#5fe6f0",
  glowBlur: 24,
  fillTarget: "area",
  gap: 24,
  contiguous: true,
  contain: false,
  copy: false,
  keepRatio: true,
  snap: false,
  symmetric: true,
  mirror: "none",
  tip: "square",
  customTip: "",
  pattern: "solid",
  pixelPerfect: false,
  shade: "light",
  shadeAmount: 0.15,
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

/**
 * ¿Sirve de algo este ajuste con los demás como están? El panel esconde los
 * que no: el color del degradado sin degradado, el tacto en el aerógrafo...
 */
export function isSettingUsed(key: keyof ToolSettings, s: ToolSettings): boolean {
  const filled = s.shapeMode !== "outline";
  switch (key) {
    case "fillColor":
      return s.shapeMode === "both";
    case "gradient":
      return filled;
    case "gradientColor":
      return filled && s.gradient !== "none";
    case "gradientAngle":
      return filled && s.gradient === "linear";
    case "shadowColor":
    case "shadowBlur":
    case "shadowX":
    case "shadowY":
      return s.shadow;
    case "glowColor":
    case "glowBlur":
      return s.glow;
    case "gap":
      return s.fillTarget === "area";
    case "pixelPerfect":
      return s.size === 1;
    case "opacity":
    case "mirror":
      return s.eraseBy === "path"; // la goma de elementos enteros no los usa
    case "calligraphy":
      return s.brushType !== "airbrush" && s.widthBy === "stroke";
    case "widthBy":
    case "thinning":
      return s.brushType !== "airbrush"; // siempre redondo y del mismo ancho
    case "taper":
    case "smoothing":
    case "streamline":
      if (s.eraseBy === "element") return false;
      return s.brushType !== "airbrush" && s.brushType !== "stamp";
    case "grain":
      return s.brushType !== "stamp";
    case "stamp":
    case "spacing":
    case "follow":
      return s.brushType === "stamp";
    case "tip":
      return s.customTip === "";
    default:
      return true;
  }
}

const FREEHAND: (keyof ToolSettings)[] = [
  "size", "opacity", "mirror", "thinning", "taper", "smoothing", "streamline", "forms", "writing",
];
export const EFFECTS: (keyof ToolSettings)[] = [
  "shadow", "shadowColor", "shadowBlur", "shadowX", "shadowY", "glow", "glowColor", "glowBlur",
];
const SHAPE: (keyof ToolSettings)[] = [
  "shapeMode", "fillColor", "gradient", "gradientColor", "gradientAngle", "size", "opacity", "dash", ...EFFECTS,
];

/**
 * Canvas y Vectorial. Los pinceles son la misma herramienta con otro carácter:
 *   lápiz = textura de grafito · bolígrafo = línea limpia, pareja con ratón
 *   pincel = caligráfico · resaltador = ancho y transparente
 */
export const sceneSetups = (eraser: "stroke" | "element"): Record<string, ToolSetup> => ({
  select: setup(["snap", "keepRatio", "contain", "copy"], { snap: eraser === "element" }),
  lasso: setup(["snap", "keepRatio", "contain", "copy"], { snap: eraser === "element" }),
  hand: setup([]),
  pencil: setup(["grain", ...FREEHAND], {
    size: 4,
    opacity: 0.9,
    grain: 0.8,
    thinning: 0.6,
    taper: 0.5,
    streamline: 0.4,
  }),
  pen: setup(["size", "opacity", "mirror", "pressure", "smoothing", "streamline", "forms", "writing"], {
    size: 3,
    thinning: 0,
    pressure: 0.6,
    streamline: 0.6,
  }),
  brush: setup(["brushType", "stamp", "spacing", "follow", "widthBy", "calligraphy", ...FREEHAND], {
    size: 14,
    widthBy: "stroke",
    calligraphy: 0.8,
    thinning: 0.85,
    taper: 0.6,
  }),
  highlighter: setup(FREEHAND, { size: 24, opacity: 0.35, thinning: 0 }),
  eraser: setup(eraser === "stroke" ? ["eraseBy", "size", "opacity", "mirror", "streamline"] : ["eraseBy", "size"], {
    size: 16,
    thinning: 0,
    eraseBy: eraser === "stroke" ? "path" : "element",
  }),
  fill: setup(["fillTarget", "gap"]),
  eyedropper: setup(["returnToPrevious"]),
  line: setup(["arrow", "size", "opacity", "dash", "round", ...EFFECTS]),
  rect: setup([...SHAPE, "radius"]),
  ellipse: setup(SHAPE),
  polygon: setup(["sides", "starDepth", ...SHAPE, "round"]),
  text: setup(["latex", "font", "fontSize", "bold", "italic", "textAlign", "maxWidth", "lineHeight", "opacity", ...EFFECTS]),
  bezier: setup([...SHAPE, "round"]),
  nodes: setup(["symmetric"]),
});

export const pixelSetups = (): Record<string, ToolSetup> => ({
  select: setup(["copy"]),
  lasso: setup(["copy"]),
  hand: setup([]),
  pencil: setup(["size", "pixelPerfect", "tip", "customTip", "pattern", "mirror"], { size: 1 }),
  eraser: setup(["size", "tip", "customTip", "pattern", "mirror"], { size: 1 }),
  shade: setup(["shade", "shadeAmount", "size", "tip", "pattern", "mirror"], { size: 1 }),
  fill: setup(["contiguous", "pattern"]),
  eyedropper: setup(["returnToPrevious"]),
  line: setup(["size", "tip", "mirror"], { size: 1 }),
  rect: setup(["shapeMode", "pattern", "size", "tip", "mirror"], { size: 1 }),
  ellipse: setup(["shapeMode", "pattern", "size", "tip", "mirror"], { size: 1 }),
});
