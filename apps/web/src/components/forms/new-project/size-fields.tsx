// Tamaño de la hoja para Canvas y Vectorial:
// plantilla · ancho y alto · unidades · DPI (si no es px) · orientación
import {
  CANVAS_TEMPLATES,
  UNIT_LABELS,
  convertUnits,
  toPx,
} from "@/project/presets";
import type { SheetSize, Units } from "@/project/types";
import { Field, NumberInput, Segmented, Select } from "../fields";

const UNIT_OPTIONS = (Object.keys(UNIT_LABELS) as Units[]).map((u) => ({
  value: u,
  label: UNIT_LABELS[u],
}));

export default function SizeFields({
  size,
  onChange,
}: {
  size: SheetSize;
  onChange: (size: SheetSize) => void;
}) {
  // La plantilla elegida se deduce del tamaño (si no coincide → personalizado)
  const widthPx = Math.round(toPx(size.width, size.units, size.dpi));
  const heightPx = Math.round(toPx(size.height, size.units, size.dpi));
  const template =
    CANVAS_TEMPLATES.find((t) => t.width === widthPx && t.height === heightPx)
      ?.name ?? "custom";
  const orientation = size.height >= size.width ? "portrait" : "landscape";

  return (
    <>
      <Field label="Plantilla">
        <Select
          value={template}
          options={[
            ...CANVAS_TEMPLATES.map((t) => ({
              value: t.name,
              label: `${t.name} · ${t.width} × ${t.height}`,
            })),
            { value: "custom", label: "Personalizado" },
          ]}
          onChange={(name) => {
            const t = CANVAS_TEMPLATES.find((t) => t.name === name);
            // Las plantillas van en px
            if (t) onChange({ ...size, width: t.width, height: t.height, units: "px" });
          }}
        />
      </Field>

      <div className="flex flex-wrap gap-3">
        <Field label="Ancho">
          <NumberInput
            value={size.width}
            step={size.units === "px" ? 1 : 0.1}
            onChange={(width) => onChange({ ...size, width })}
          />
        </Field>
        <Field label="Alto">
          <NumberInput
            value={size.height}
            step={size.units === "px" ? 1 : 0.1}
            onChange={(height) => onChange({ ...size, height })}
          />
        </Field>
        <Field label="Unidades">
          <Select
            value={size.units}
            options={UNIT_OPTIONS}
            // Al cambiar de unidad se convierte el número: el tamaño real no cambia
            onChange={(units) =>
              onChange({
                ...size,
                units,
                width: convertUnits(size.width, size.units, units, size.dpi),
                height: convertUnits(size.height, size.units, units, size.dpi),
              })
            }
          />
        </Field>
        {/* DPI solo importa al pasar de medidas físicas (mm, cm, in) a píxeles */}
        {size.units !== "px" && (
          <Field label="Resolución (DPI)">
            <NumberInput
              value={size.dpi}
              onChange={(dpi) => onChange({ ...size, dpi })}
            />
          </Field>
        )}
      </div>

      <Field label="Orientación" group>
        <Segmented
          value={orientation}
          options={[
            { value: "portrait", label: "Vertical" },
            { value: "landscape", label: "Horizontal" },
          ]}
          // Cambiar de orientación = intercambiar ancho y alto
          onChange={(o) => {
            if (o !== orientation) {
              onChange({ ...size, width: size.height, height: size.width });
            }
          }}
        />
      </Field>
      {size.units !== "px" && (
        <span className="text-xs text-muted">
          = {widthPx} × {heightPx} px
        </span>
      )}
    </>
  );
}
