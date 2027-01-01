// Ajustes de la herramienta activa. Se construye solo a partir de los que
// usa cada una (setup.keys) y de cómo se muestra cada ajuste (SETTING_CONTROLS).
import { isSettingUsed, type ToolSettings, type ToolSetup, type ToolStyle } from "@dottosora/tools";
import { PIXEL_MAX_SIZE, SETTING_CONTROLS, settingChange, type SettingControl } from "@/drawing/setting-controls";
import type { ToolId } from "@/drawing/tool-items";
import { canReadHandwriting } from "@/drawing/handwriting";
import { useMaterials } from "@/materials/library";
import type { Mode } from "@/project/types";
import StrokePreview from "../ui/stroke-preview";
import SettingField from "./setting-field";

const button = "dialog-box px-4 py-2 clic-btn cursor-pointer self-start text-sm";

export default function ToolPanel({
  toolId,
  setup,
  style,
  mode,
  onChange,
  onFitView,
}: {
  toolId: ToolId | null;
  setup: ToolSetup | null;
  /** Ajustes actuales + color activo */
  style: ToolStyle;
  mode: Mode;
  onChange: (settings: ToolSettings) => void;
  onFitView: () => void;
}) {
  const brushes = useMaterials("brush", mode);
  const pixelArt = mode === "pixel-art";
  if (!toolId || !setup) {
    return <p className="text-muted">Elige una herramienta para ver sus ajustes.</p>;
  }

  const { color, ...settings } = style;
  const keys = setup.keys.filter(
    (key) => isSettingUsed(key, settings) && (key !== "writing" || canReadHandwriting),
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
      {setup.keys.includes("smoothing") && <StrokePreview style={{ ...settings, color }} />}

      {keys.map((key) => (
        <SettingField
          key={key}
          control={controlOf(key)}
          value={settings[key]}
          onChange={(value) => onChange({ ...settings, ...settingChange(key, value, settings, brushes) })}
        />
      ))}

      {(keys.includes("pressure") || (keys.includes("widthBy") && settings.widthBy === "pressure")) && (
        <p className="text-sm text-muted">
          Si al apretar no cambia el grosor, activa Windows Ink en el programa
          de tu tableta: sin eso se presenta como un ratón.
        </p>
      )}
      {mode === "vectorial" && keys.includes("eraseBy") && settings.eraseBy === "path" && (
        <p className="text-sm text-muted">
          Corta trazos, líneas y contornos. Los textos, las imágenes y las
          formas con relleno, flecha, sombra, brillo o línea discontinua no se
          pueden cortar.
        </p>
      )}
      {keys.includes("forms") && settings.forms !== "off" && (
        <p className="text-sm text-muted">
          Si al terminar te quedas quieto sin soltar, se convierte en la forma
          que parece.
        </p>
      )}
      {setup.keys.includes("writing") && !canReadHandwriting && (
        <p className="text-sm text-muted">
          Pasar a texto lo escrito a mano solo funciona en la app de Windows: el
          navegador no sabe leerlo.
        </p>
      )}
      {keys.includes("latex") && settings.latex && (
        <p className="text-sm text-muted">
          Escribe código LaTeX, como \frac{"{a}{b}"} o \sqrt{"{x}"}: una fórmula por línea. Para
          mezclarlas con texto, ponlas entre $: «El área es $\pi r^2$». Haz clic en una para cambiarla.
        </p>
      )}
      {toolId === "nodes" && (
        <p className="text-sm text-muted">
          Doble clic en la línea añade un nodo. Doble clic en un nodo lo cambia
          entre esquina y curva. Supr quita el elegido.
        </p>
      )}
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
