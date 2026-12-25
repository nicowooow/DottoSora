// Ajustes de la herramienta activa. Se construye solo a partir de los que
// usa cada una (setup.keys) y de cómo se muestra cada ajuste (SETTING_CONTROLS).
import type { ToolSettings, ToolSetup, ToolStyle } from "@dottosora/tools";
import { SETTING_CONTROLS, type SettingControl } from "@/drawing/setting-controls";
import type { ToolId } from "@/drawing/tool-items";
import StrokePreview from "../ui/stroke-preview";
import SettingField from "./setting-field";

const button = "dialog-box px-4 py-2 clic-btn cursor-pointer self-start text-sm";
/** Celdas: más de 16 taparía casi toda la hoja */
const PIXEL_MAX_SIZE = 16;

export default function ToolPanel({
  toolId,
  setup,
  style,
  pixelArt,
  onChange,
  onFitView,
}: {
  toolId: ToolId | null;
  setup: ToolSetup | null;
  /** Ajustes actuales + color activo */
  style: ToolStyle;
  pixelArt: boolean;
  onChange: (settings: ToolSettings) => void;
  onFitView: () => void;
}) {
  if (!toolId || !setup) {
    return <p className="text-muted">Elige una herramienta para ver sus ajustes.</p>;
  }

  const { color, ...settings } = style;
  const keys = setup.keys.filter(
    (key) =>
      (key !== "fillColor" || settings.shapeMode === "both") &&
      (key !== "gap" || settings.fillTarget === "area"),
  );

  const controlOf = (key: keyof ToolSettings): SettingControl => {
    const control = SETTING_CONTROLS[key];
    if (!pixelArt) return control;
    if (key === "size" && control.type === "range") {
      return { ...control, max: PIXEL_MAX_SIZE };
    }
    // Una celda solo tiene un color: "ambos" sería igual que "relleno"
    if (key === "shapeMode" && control.type === "choice") {
      return { ...control, options: control.options.filter((o) => o.value !== "both") };
    }
    return control;
  };

  return (
    <>
      {keys.includes("smoothing") && <StrokePreview style={{ ...settings, color }} />}

      {keys.map((key) => (
        <SettingField
          key={key}
          control={controlOf(key)}
          value={settings[key]}
          onChange={(value) => onChange({ ...settings, [key]: value })}
        />
      ))}

      {toolId === "hand" ? (
        <>
          <p className="text-sm text-muted">
            También mueves la vista con el clic central, sin cambiar de
            herramienta. La rueda acerca y aleja.
          </p>
          <button type="button" className={button} onClick={onFitView}>
            Centrar el dibujo
          </button>
        </>
      ) : (
        <button type="button" className={button} onClick={() => onChange(setup.initial)}>
          Restablecer
        </button>
      )}
    </>
  );
}
