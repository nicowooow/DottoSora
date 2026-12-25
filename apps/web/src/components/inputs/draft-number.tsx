// Número que se aplica al terminar (Enter o al salir), no con cada tecla:
// escribir "120" no debe pasar antes por "1" y "12".
//   ↑ ↓ = de 1 en 1 (con Shift, de 10 en 10) · Esc = dejarlo como estaba
import { useState } from "react";
import { inputClass } from "../forms/fields";

export default function DraftNumber({
  label,
  value,
  disabled,
  onCommit,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onCommit: (value: number) => void;
}) {
  /** Lo que se está escribiendo; null = se enseña value */
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const next = Number(draft.replace(",", "."));
    if (draft.trim() !== "" && Number.isFinite(next)) onCommit(next);
    setDraft(null);
  };

  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="w-10 shrink-0">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        disabled={disabled}
        value={draft ?? String(Math.round(value * 10) / 10)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          // Al salir se aplica (onBlur), y los atajos vuelven al dibujo
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape" && draft !== null) {
            e.preventDefault(); // solo deshace lo escrito, no cierra el panel
            setDraft(null);
          }
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const step = (e.shiftKey ? 10 : 1) * (e.key === "ArrowUp" ? 1 : -1);
            setDraft(null);
            onCommit(value + step);
          }
        }}
        className={`${inputClass} w-full min-w-0 disabled:opacity-40`}
      />
    </label>
  );
}
