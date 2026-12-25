// Texto que se edita en el sitio: parece texto normal hasta que se pulsa.
// Se guarda al salir o con Enter. Esc = dejarlo como estaba.
import { useState, type KeyboardEvent } from "react";

export default function EditableText({
  label,
  value,
  placeholder,
  multiline = false,
  autoFocus = false,
  className = "",
  onCommit,
  onDone,
}: {
  label: string;
  value: string;
  placeholder?: string;
  /** Varias líneas: Enter no lo termina. También puede quedarse vacío */
  multiline?: boolean;
  autoFocus?: boolean;
  className?: string;
  /** Solo si cambió */
  onCommit: (value: string) => void;
  /** Al salir, haya cambiado o no */
  onDone?: () => void;
}) {
  /** Lo que se está escribiendo; null = se enseña value */
  const [draft, setDraft] = useState<string | null>(null);

  const finish = () => {
    const next = draft?.trim();
    if (next !== undefined && next !== value && (next || multiline)) onCommit(next);
    setDraft(null);
    onDone?.();
  };

  const props = {
    "aria-label": label,
    value: draft ?? value,
    placeholder,
    autoFocus,
    onBlur: finish,
    onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !multiline) e.currentTarget.blur();
      if (e.key === "Escape") {
        e.preventDefault(); // que no retroceda también la galería
        setDraft(null);
        onDone?.();
      }
    },
    className: `bg-transparent outline-none border-2 border-transparent hover:border-deep focus:border-glow focus:bg-night placeholder:text-muted ${className}`,
  };

  return multiline ? (
    <textarea
      {...props}
      rows={1}
      onChange={(e) => setDraft(e.target.value)}
    />
  ) : (
    <input
      {...props}
      type="text"
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
    />
  );
}
