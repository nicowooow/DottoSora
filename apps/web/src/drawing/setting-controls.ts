// Cómo se muestra cada ajuste en el panel: nombre, tipo de control y opciones.
import { TEXT_FONTS, type ToolSettings } from "@dottosora/tools";

type Value = string | number | boolean;

export type SettingControl = { label: string } & (
  | { type: "range"; min: number; max: number; unit: "px" | "%" }
  | { type: "choice"; options: { value: Value; label: string }[] }
  | { type: "color" }
);

const percent = (label: string): SettingControl => ({ label, type: "range", min: 0, max: 1, unit: "%" });
const px = (label: string, min: number, max: number): SettingControl => ({ label, type: "range", min, max, unit: "px" });
const choice = (label: string, options: [Value, string][]): SettingControl => ({
  label,
  type: "choice",
  options: options.map(([value, text]) => ({ value, label: text })),
});

export const SETTING_CONTROLS: Record<keyof ToolSettings, SettingControl> = {
  size: px("Grosor", 1, 100),
  opacity: { ...percent("Opacidad"), min: 0.05 } as SettingControl,
  thinning: percent("Variación de grosor"),
  smoothing: percent("Suavidad del borde"),
  streamline: percent("Estabilizador (quita el temblor)"),
  shapeMode: choice("Pintar", [["outline", "Contorno"], ["fill", "Relleno"], ["both", "Ambos"]]),
  fillColor: { label: "Color de relleno", type: "color" },
  dash: choice("Línea", [["solid", "Continua"], ["dashed", "Rayas"], ["dotted", "Puntos"]]),
  round: choice("Puntas y esquinas", [[false, "Rectas"], [true, "Redondas"]]),
  radius: px("Redondeo de esquinas", 0, 200),
  fontSize: px("Tamaño de letra", 8, 300),
  font: choice("Letra", TEXT_FONTS.map((f) => [f, f])),
  fillTarget: choice("Qué pinta en las formas", [["fill", "Relleno"], ["stroke", "Borde"]]),
  contiguous: choice("Qué rellena", [[true, "Zona conectada"], [false, "Todo ese color"]]),
  contain: choice("Qué elige la zona", [[false, "Lo que toque"], [true, "Solo lo de dentro"]]),
  copy: choice("Al arrastrar", [[false, "Mover"], [true, "Dejar una copia"]]),
  symmetric: choice("Tiradores de la curva", [[true, "Simétricos"], [false, "Independientes"]]),
  tip: choice("Punta", [["square", "Cuadrada"], ["round", "Redonda"]]),
  mirror: choice("Simetría", [["none", "No"], ["x", "Horizontal"], ["y", "Vertical"], ["both", "Ambas"]]),
  returnToPrevious: choice("Después de coger un color", [[false, "Seguir con el cuentagotas"], [true, "Volver a la anterior"]]),
};
