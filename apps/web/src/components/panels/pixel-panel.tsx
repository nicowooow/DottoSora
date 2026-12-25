// Lo marcado con Seleccionar o Lazo en Pixel Art: copiar, voltear, girar...
import { useSyncExternalStore } from "react";
import type { Editor, PixelObjects } from "@dottosora/tools";
import { Field } from "../forms/fields";
import { Action, ActionRow } from "../ui/action";

export default function PixelPanel({
  editor,
  pixels,
  color,
  onCopy,
  onPaste,
}: {
  editor: Editor;
  pixels: PixelObjects;
  /** El activo: para el contorno */
  color: string;
  onCopy: () => void;
  onPaste: () => void;
}) {
  const bounds = useSyncExternalStore(editor.subscribe, pixels.bounds);

  if (!bounds) {
    return (
      <>
        <p className="text-sm text-muted">
          Marca una zona del dibujo para ver sus opciones.
        </p>
        <ActionRow>
          <Action title="Ctrl+A" onClick={pixels.selectAll}>Marcar todo</Action>
          <Action title="Ctrl+V" onClick={onPaste}>Pegar</Action>
        </ActionRow>
      </>
    );
  }
  return (
    <>
      <p className="text-sm text-muted">
        Zona de {bounds.width} × {bounds.height}. Las flechas la mueven.
      </p>
      <ActionRow>
        <Action title="Ctrl+C" onClick={onCopy}>Copiar</Action>
        <Action title="Ctrl+V" onClick={onPaste}>Pegar</Action>
        <Action title="Ctrl+D" onClick={pixels.duplicate}>Duplicar</Action>
        <Action title="Supr" onClick={pixels.remove}>Eliminar</Action>
      </ActionRow>
      <Field label="Transformar" group>
        <ActionRow>
          <Action onClick={() => pixels.flip("x")}>Voltear ↔</Action>
          <Action onClick={() => pixels.flip("y")}>Voltear ↕</Action>
          <Action onClick={pixels.rotate}>Girar 90°</Action>
          <Action onClick={pixels.double}>Ampliar ×2</Action>
        </ActionRow>
      </Field>
      <Field label="Efectos" group>
        <ActionRow>
          <Action onClick={() => pixels.outline(color)}>Contorno con el color activo</Action>
        </ActionRow>
      </Field>
    </>
  );
}
