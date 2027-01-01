// Dar otro color, grosor o tamaño a una parte de un texto ya escrito.
import { useState } from "react";
import { spanPieces, type SpanLook, type TextElement } from "@dottosora/tools";
import { Field, inputClass } from "../forms/fields";
import DraftNumber from "../inputs/draft-number";
import { Action, ActionRow } from "../ui/action";

export default function TextParts({
  text,
  onChange,
}: {
  text: TextElement;
  /** look null = que vuelva a ser como el resto */
  onChange: (range: { from: number; to: number }, look: SpanLook | null) => void;
}) {
  const [range, setRange] = useState({ from: 0, to: 0 });
  const chosen = range.to > range.from;
  // Como es la primera letra elegida
  const piece = spanPieces(text.text.length, text.spans).find((s) => s.from <= range.from && s.to > range.from);
  const { color = text.color, bold = text.bold ?? false, size = text.size } = piece ?? {};

  return (
    <Field label="Solo una parte del texto" group>
      <textarea
        // Sin readOnly, que no deja marcar con el teclado. Lo que se escriba no cuenta
        onChange={() => {}}
        spellCheck={false}
        aria-label="Marca la parte que quieras cambiar"
        value={text.text}
        rows={Math.min(6, text.text.split("\n").length + 1)}
        onSelect={(e) => setRange({ from: e.currentTarget.selectionStart, to: e.currentTarget.selectionEnd })}
        className={`${inputClass} w-full resize-y text-sm`}
      />
      {chosen ? (
        <>
          <ActionRow>
            <Action active={bold} onClick={() => onChange(range, { bold: !bold })}>Negrita</Action>
            <Action onClick={() => onChange(range, null)}>Como el resto</Action>
          </ActionRow>
          <div className="flex items-center gap-3">
            <input
              type="color"
              aria-label="Color de la parte marcada"
              value={color}
              onChange={(e) => onChange(range, { color: e.target.value })}
              className="px-color"
            />
            <DraftNumber
              label="Letra"
              value={size}
              onCommit={(v) => onChange(range, { size: Math.min(2000, Math.max(1, v)) })}
            />
          </div>
        </>
      ) : (
        <p className="text-xs text-muted">Marca una palabra o un trozo para cambiarle el color, la negrita o el tamaño.</p>
      )}
    </Field>
  );
}
