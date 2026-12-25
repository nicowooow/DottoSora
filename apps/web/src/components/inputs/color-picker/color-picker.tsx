// Selector en arcos (ColorWheel) pegado al borde izquierdo, conectado a un color "#rrggbb".
// No es un <dialog>: se puede seguir dibujando con él abierto.
import { useState } from "react";
import { projectPalette } from "@/drawing/allowed-color";
import type { Project } from "@/project/types";
import { loadSavedColors, toggleSavedColor } from "@/settings/saved-colors";
import { hexToRgb, hslToRgb, rgbToHex, rgbToHsl, type HSL } from "./color";
import { ColorWheel } from "./color-wheel";

export default function ColorPicker({
  project,
  color,
  onChange,
}: {
  project: Project;
  color: string;
  onChange: (color: string) => void;
}) {
  // Se guarda el HSL elegido: en hex, un gris o un negro pierden el tono
  // y los arcos saltarían
  const [picked, setPicked] = useState<HSL>({ h: 0, s: 0, l: 0 });
  const same = rgbToHex(hslToRgb(picked)) === color.toLowerCase();
  // Si el color vino de fuera (cuentagotas, paleta), se calcula a partir de él
  const value = same ? picked : rgbToHsl(hexToRgb(color), picked.h);

  const [saved, setSaved] = useState(loadSavedColors);

  const { colors, locked } = projectPalette(project);

  return (
    <div className="fixed left-(--layers) top-1/2 -translate-y-1/2 z-10 pointer-events-none">
      <ColorWheel
        value={value}
        onChange={(hsl) => {
          setPicked(hsl);
          onChange(rgbToHex(hslToRgb(hsl)));
        }}
        palette={colors}
        saved={saved}
        onToggleSaved={() => setSaved(toggleSavedColor(saved, color))}
        color={color}
        onPick={onChange}
        onlyPalette={locked}
      />
    </div>
  );
}
