// Lo marcado con Seleccionar o Lazo en Pixel Art: copiar, voltear, girar...
import { useSyncExternalStore } from "react";
import type { Editor, PixelObjects } from "@dottosora/tools";
import { Field } from "../forms/fields";
import { shortcutLabel, useShortcutKeys } from "@/settings/shortcuts";
import { Action, ActionRow } from "../ui/action";

export default function PixelPanel({
  editor,
  pixels,
  color,
  onCopy,
  onPaste,
  pasting,
}: {
  editor: Editor;
  pixels: PixelObjects;
  /** El activo: para el contorno */
  color: string;
  onCopy: () => void;
  onPaste: () => void;
  pasting: boolean;
}) {
  const bounds = useSyncExternalStore(editor.subscribe, pixels.bounds);
  const shortcuts = useShortcutKeys();

  if (!bounds) {
    return (
      <>
        <p className="text-sm text-muted">
          Marca una zona del dibujo para ver sus opciones.
        </p>
        <ActionRow>
          <Action title={shortcutLabel(shortcuts.selectAll)} onClick={pixels.selectAll}>Marcar todo</Action>
          <Action title="Ctrl+V" busy={pasting} onClick={onPaste}>Pegar</Action>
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
        <Action title={shortcutLabel(shortcuts.copy)} onClick={onCopy}>Copiar</Action>
        <Action title="Ctrl+V" busy={pasting} onClick={onPaste}>Pegar</Action>
        <Action title={shortcutLabel(shortcuts.duplicate)} onClick={pixels.duplicate}>Duplicar</Action>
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
