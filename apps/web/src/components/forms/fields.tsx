// Piezas pequeñas de formulario con la estética pixel de DottoSora.
// Las usan los formularios de "nuevo proyecto".
import "@styles/dialog.css";
import "@styles/color-pill.css";
import "@styles/select.css";
import { useId, type ReactNode } from "react";

const labelClass = "font-silk text-xs text-muted";
export const inputClass =
  "bg-night border-2 border-deep px-2 py-1 text-ice outline-none focus:border-glow";

/** Etiqueta + control. group = para varios radios (fieldset/legend) */
export function Field({
  label,
  children,
  group = false,
}: {
  label: string;
  children: ReactNode;
  group?: boolean;
}) {
  if (group) {
    return (
      <fieldset className="flex flex-col gap-1">
        <legend className={`${labelClass} mb-1`}>{label}</legend>
        {children}
      </fieldset>
    );
  }
  return (
    <label className="flex flex-col gap-1">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function NumberInput({
  value,
  onChange,
  min = 1,
  step = 1,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  step?: number;
}) {
  return (
    <input
      type="number"
      value={value}
      min={min}
      step={step}
      // valueAsNumber es NaN si el campo está vacío: lo ignoramos
      onChange={(e) => {
        if (!Number.isNaN(e.target.valueAsNumber)) onChange(e.target.valueAsNumber);
      }}
      className={`${inputClass} w-24`}
    />
  );
}

export function Select<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="px-select"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Botones de "elige uno" (radios escondidos con sr-only + label con borde pixel).
 * El elegido se pinta con fondo deep cambiando la variable --dialog-bg.
 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <div className="flex flex-wrap gap-3">
      {options.map((o) => (
        <label
          key={o.value}
          className="dialog-box [--px-corner:3px] [--px-border:2px] px-3.5 py-2 text-sm cursor-pointer text-muted has-checked:text-ice has-checked:[--dialog-bg:var(--color-deep)] has-focus-visible:outline-2 has-focus-visible:outline-glow"
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** Elegir un color de una lista (usa la clase color-pill de color-pill.css) */
export function Swatches({
  value,
  colors,
  onChange,
}: {
  value: string;
  colors: { name: string; color: string }[];
  onChange: (color: string) => void;
}) {
  const name = useId();
  return (
    <div className="flex flex-wrap gap-3">
      {colors.map((c) => (
        <label
          key={c.name}
          className="flex flex-col items-center gap-1 text-xs cursor-pointer"
        >
          <input
            type="radio"
            name={name}
            className="color-pill"
            checked={value === c.color}
            onChange={() => onChange(c.color)}
            style={
              c.color === "transparent"
                ? {
                    // tablero de cuadros = transparente
                    background:
                      "repeating-conic-gradient(#3A3F47 0 25%, #2A2E35 0 50%) 0 0 / 12px 12px",
                  }
                : { backgroundColor: c.color }
            }
          />
          {c.name}
        </label>
      ))}
    </div>
  );
}

/** Opciones opcionales plegadas (<details> nativo, sin JS) */
export function MoreOptions({ children }: { children: ReactNode }) {
  return (
    <details className="flex flex-col gap-3">
      <summary className={`${labelClass} cursor-pointer select-none`}>
        Más opciones
      </summary>
      <div className="flex flex-col gap-3 pt-3">{children}</div>
    </details>
  );
}
