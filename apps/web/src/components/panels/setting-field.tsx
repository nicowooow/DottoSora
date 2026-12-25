// Un ajuste (deslizador, opciones o color), según SETTING_CONTROLS.
import type { ToolSettings } from "@dottosora/tools";
import type { SettingControl } from "@/drawing/setting-controls";
import { Field, Segmented } from "../forms/fields";

export default function SettingField({
  control,
  value,
  onChange,
}: {
  control: SettingControl;
  value: ToolSettings[keyof ToolSettings];
  onChange: (value: string | number | boolean) => void;
}) {
  switch (control.type) {
    case "range": {
      const isPercent = control.unit === "%";
      const shown = isPercent ? `${Math.round(Number(value) * 100)}%` : `${value} px`;
      return (
        <Field label={`${control.label}: ${shown}`}>
          <input
            type="range"
            min={control.min}
            max={control.max}
            step={isPercent ? 0.05 : 1}
            value={Number(value)}
            onChange={(e) => onChange(e.target.valueAsNumber)}
            className="i-range w-full"
          />
        </Field>
      );
    }
    case "choice":
      return (
        <Field label={control.label} group>
          <Segmented
            // Los radios usan texto; se vuelve al valor real (true, "fill"...)
            value={String(value)}
            options={control.options.map((o) => ({ value: String(o.value), label: o.label }))}
            onChange={(text) => {
              const option = control.options.find((o) => String(o.value) === text);
              if (option) onChange(option.value);
            }}
          />
        </Field>
      );
    case "color":
      return (
        <Field label={control.label}>
          <input
            type="color"
            value={String(value)}
            onChange={(e) => onChange(e.target.value)}
            className="h-10 w-full bg-night border-2 border-deep cursor-pointer outline-none focus:border-glow"
          />
        </Field>
      );
  }
}
