// Cómo se muestra cada ajuste en el panel: nombre, tipo de control y opciones.
import type { ToolSettings } from "@dottosora/tools";
import type { BrushMaterial } from "@/materials/types";

type Value = string | number | boolean;

export type SettingControl = { label: string } & (
  | { type: "range"; min: number; max: number; unit: "px" | "%" | "°" | "" }
  | { type: "choice"; options: { value: Value; label: string }[] }
  | { type: "color" }
  /** Una punta subida por el usuario. none = texto para no usar ninguna */
  | { type: "tip"; none?: string }
  /** Las letras de la app y las del usuario */
  | { type: "font" }
);

const percent = (label: string): SettingControl => ({ label, type: "range", min: 0, max: 1, unit: "%" });
const range = (label: string, min: number, max: number, unit: "px" | "°" | ""): SettingControl => ({
  label,
  type: "range",
  min,
  max,
  unit,
});
const px = (label: string, min: number, max: number) => range(label, min, max, "px");
const choice = (label: string, options: [Value, string][]): SettingControl => ({
  label,
  type: "choice",
  options: options.map(([value, text]) => ({ value, label: text })),
});

/** Pixel Art, en celdas: más de 16 taparía casi toda la hoja */
export const PIXEL_MAX_SIZE = 16;

export const SETTING_CONTROLS: Record<keyof ToolSettings, SettingControl> = {
  size: px("Grosor", 1, 100),
  opacity: { ...percent("Opacidad"), min: 0.05 } as SettingControl,
  thinning: percent("Variación de grosor"),
  pressure: percent("Presión del lápiz"),
  widthBy: choice("El grosor cambia con", [["stroke", "El trazo"], ["pressure", "La presión del lápiz"]]),
  taper: percent("Puntas finas"),
  calligraphy: percent("Caligrafía (grueso al bajar)"),
  grain: percent("Textura de lápiz"),
  brushType: choice("Tipo de pincel", [
    ["ink", "Tinta"],
    ["airbrush", "Aerógrafo"],
    ["watercolor", "Acuarela"],
    ["chalk", "Tiza"],
    ["stamp", "Mis pinceles"],
  ]),
  stamp: { label: "Mis pinceles", type: "tip" },
  spacing: { ...percent("Separación"), min: 0.05, max: 3 } as SettingControl,
  follow: choice("Dirección de la punta", [[false, "Fija"], [true, "Sigue el trazo"]]),
  eraseBy: choice("Qué borra", [["path", "Por donde pasa"], ["element", "El trazo completo"]]),
  forms: choice("Reconocer formas", [["off", "No"], ["ask", "Preguntar"], ["always", "Siempre"]]),
  writing: choice("Al escribir a mano", [["off", "Nada"], ["ask", "Ofrecer pasarlo a texto"]]),
  smoothing: percent("Suavidad del borde"),
  streamline: percent("Estabilizador (quita el temblor)"),
  shapeMode: choice("Pintar", [["outline", "Contorno"], ["fill", "Relleno"], ["both", "Ambos"]]),
  fillColor: { label: "Color de relleno", type: "color" },
  gradient: choice("Degradado", [["none", "No"], ["linear", "Lineal"], ["radial", "Radial"]]),
  gradientColor: { label: "Segundo color del degradado", type: "color" },
  gradientAngle: range("Dirección del degradado", 0, 360, "°"),
  dash: choice("Línea", [["solid", "Continua"], ["dashed", "Rayas"], ["dotted", "Puntos"]]),
  round: choice("Puntas y esquinas", [[false, "Rectas"], [true, "Redondas"]]),
  radius: px("Redondeo de esquinas", 0, 200),
  arrow: choice("Flecha", [["none", "No"], ["end", "Al final"], ["both", "En los dos lados"]]),
  sides: range("Lados o puntas", 3, 24, ""),
  starDepth: { ...percent("Estrella (0 = polígono)"), max: 0.9 } as SettingControl,
  fontSize: px("Tamaño de letra", 8, 300),
  font: { label: "Letra", type: "font" },
  bold: choice("Grosor de letra", [[false, "Normal"], [true, "Negrita"]]),
  latex: choice("Escribir", [[false, "Texto"], [true, "Fórmulas (LaTeX)"]]),
  textAlign: choice("Alinear el texto", [["left", "Izquierda"], ["center", "Centro"], ["right", "Derecha"]]),
  maxWidth: px("Ancho máximo (0 = sin límite)", 0, 2000),
  lineHeight: { ...percent("Separación entre líneas"), min: 0.8, max: 3 } as SettingControl,
  shadow: choice("Sombra", [[false, "No"], [true, "Sí"]]),
  shadowColor: { label: "Color de la sombra", type: "color" },
  shadowBlur: px("Difuminado de la sombra", 0, 100),
  shadowX: px("Sombra a la derecha", -100, 100),
  shadowY: px("Sombra hacia abajo", -100, 100),
  glow: choice("Brillo (neón)", [[false, "No"], [true, "Sí"]]),
  glowColor: { label: "Color del brillo", type: "color" },
  glowBlur: px("Tamaño del brillo", 1, 150),
  italic: choice("Inclinación", [[false, "Recta"], [true, "Cursiva"]]),
  fillTarget: choice("Qué pinta", [
    ["area", "Zona cerrada"],
    ["fill", "Forma o trazo entero"],
    ["stroke", "Borde"],
    ["background", "Todo el fondo"],
  ]),
  gap: px("Cerrar huecos de hasta", 0, 60),
  contiguous: choice("Qué rellena", [[true, "Zona conectada"], [false, "Todo ese color"]]),
  contain: choice("Qué elige la zona", [[false, "Lo que toque"], [true, "Solo lo de dentro"]]),
  copy: choice("Al arrastrar", [[false, "Mover"], [true, "Dejar una copia"]]),
  keepRatio: choice("Al escalar", [[true, "Sin deformar"], [false, "Libre"]]),
  snap: choice("Pegarse a bordes y centros", [[true, "Sí"], [false, "No"]]),
  symmetric: choice("Tiradores de la curva", [[true, "Simétricos"], [false, "Independientes"]]),
  tip: choice("Punta", [["square", "Cuadrada"], ["round", "Redonda"]]),
  customTip: { label: "Punta propia", type: "tip", none: "No" },
  mirror: choice("Simetría", [["none", "No"], ["x", "Horizontal"], ["y", "Vertical"], ["both", "Ambas"]]),
  pattern: choice("Trama", [
    ["solid", "Lisa"],
    ["checker", "Ajedrez"],
    ["dots", "Puntos"],
    ["lines", "Líneas"],
  ]),
  pixelPerfect: choice("Esquinas dobles", [[false, "Dejarlas"], [true, "Quitarlas"]]),
  shade: choice("Qué hace (Shift = al revés)", [["light", "Aclarar"], ["dark", "Oscurecer"]]),
  shadeAmount: { ...percent("Intensidad"), min: 0.05, max: 0.5 } as SettingControl,
  returnToPrevious: choice("Después de coger un color", [[false, "Seguir con el cuentagotas"], [true, "Volver a la anterior"]]),
};

/** Lo que cambia al tocar un ajuste. Los de pinceles propios arrastran otros */
export function settingChange(
  key: keyof ToolSettings,
  value: Value,
  settings: ToolSettings,
  brushes: BrushMaterial[],
): Partial<ToolSettings> {
  const stampOf = (brush: BrushMaterial | undefined) =>
    brush && { stamp: brush.id, spacing: brush.spacing };
  if (key === "stamp") return { ...stampOf(brushes.find((b) => b.id === value)) };
  if (key === "brushType" && value === "stamp" && !brushes.some((b) => b.id === settings.stamp)) {
    return { brushType: "stamp", ...stampOf(brushes[0]) };
  }
  // Con una sola celda no se vería la punta
  if (key === "customTip" && value !== "" && settings.size === 1) {
    return { customTip: String(value), size: 8 };
  }
  return { [key]: value };
}
