// Un ajuste (deslizador, opciones, color, punta o letra), según SETTING_CONTROLS.
import { TEXT_FONTS, type ToolSettings } from "@dottosora/tools";
import { useProject } from "@/context/project-context";
import type { SettingControl } from "@/drawing/setting-controls";
import { useMaterials } from "@/materials/library";
import { Field, Segmented } from "../forms/fields";
import TipPicker from "../ui/tip-picker";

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
      const shown = isPercent
        ? `${Math.round(Number(value) * 100)}%`
        : `${value}${control.unit === "px" ? " px" : control.unit}`;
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
    case "tip":
      return (
        <Field label={control.label} group>
          <TipPicker value={String(value)} none={control.none} onChange={onChange} />
        </Field>
      );
    case "font":
      return (
        <Field label={control.label} group>
          <FontPicker value={String(value)} onChange={onChange} />
        </Field>
      );
    case "color":
      return (
        <Field label={control.label}>
          <input
            type="color"
            value={String(value)}
            onChange={(e) => onChange(e.target.value)}
            className="px-color"
          />
        </Field>
      );
  }
}

function FontPicker({ value, onChange }: { value: string; onChange: (font: string) => void }) {
  const { project } = useProject();
  const mine = useMaterials("font", project?.mode);
  return (
    <Segmented
      value={value}
      options={[
        ...TEXT_FONTS.map((f) => ({ value: f, label: f })),
        ...mine.map((m) => ({ value: m.family, label: m.name })),
      ]}
      onChange={onChange}
    />
  );
}
