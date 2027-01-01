// Barra sobre lo elegido con Seleccionar o Lazo: lo más usado a mano, para
// quien dibuja solo con el lápiz y no tiene teclado.
import { useSyncExternalStore } from "react";
import { rectsTouch } from "@dottosora/core";
import type { Editor, Objects, PixelObjects } from "@dottosora/tools";
import { shortcutLabel, useShortcutKeys } from "@/settings/shortcuts";
import UseSvg from "../ui/use-svg";

/** Hueco hasta lo elegido, en px: por encima queda el círculo de girar */
const GAP = 38;
const HEIGHT = 44;
/** Lo que ocupan arriba la cabecera y la regla */
const TOP = 80;

export default function SelectionBar({
  editor,
  objects,
  pixels,
  onCopy,
  onSavePiece,
  onRemove,
}: {
  editor: Editor;
  objects: Objects | null;
  /** En Pixel Art, en vez de objects. No hay nada que bloquear */
  pixels: PixelObjects | null;
  onCopy: () => void;
  onSavePiece: () => void;
  onRemove: () => void;
}) {
  const chosen = objects ?? pixels;
  const getBounds = () => (objects ? objects.state().bounds : (pixels?.bounds() ?? null));
  const bounds = useSyncExternalStore(editor.subscribe, getBounds);
  const locked = useSyncExternalStore(editor.subscribe, () => objects?.state().locked ?? false);
  const view = useSyncExternalStore(editor.subscribe, editor.view);
  const seen = useSyncExternalStore(editor.subscribe, () => {
    const b = getBounds();
    return b !== null && rectsTouch(b, editor.visible());
  });
  const keys = useShortcutKeys();
  if (!chosen || !bounds || !seen) return null;

  const x = (bounds.x + bounds.width / 2) * view.scale + view.x;
  const top = bounds.y * view.scale + view.y;
  const bottom = top + bounds.height * view.scale;
  const above = top - GAP - HEIGHT;
  // Si arriba no cabe, debajo; y sin salirse nunca de la pantalla
  const y = above >= TOP ? above : Math.max(TOP, bottom + 12);

  return (
    <div
      role="toolbar"
      aria-label="Selección"
      // Sin quitar el foco al dibujo: Intro no debe repetir el último botón
      onMouseDown={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      className="dialog-box [--px-corner:3px] [--px-border:2px] fixed! top-0 left-0 z-10 w-max h-11 px-1.5 flex items-center text-fg"
      style={{
        transform: `translate(max(0.5rem, min(${x}px - 50%, 100vw - var(--layers) - 100% - 0.5rem)), min(${y}px, 100vh - 100% - 5rem))`,
      }}
    >
      <BarButton icon="paperclip" label="Copiar" shortcut={shortcutLabel(keys.copy)} onClick={onCopy} />
      <Separator />
      {objects && (
        <BarButton
          icon={locked ? "lock" : "lock-open"}
          label={locked ? "Desbloquear" : "Bloquear"}
          onClick={() => objects.setLocked(!locked)}
        />
      )}
      <BarButton icon="copy" label="Duplicar" shortcut={shortcutLabel(keys.duplicate)} onClick={chosen.duplicate} />
      <BarButton icon="bookmark-plus" label="Guardar en Mis piezas" onClick={onSavePiece} />
      <BarButton icon="trash-2" label="Eliminar" shortcut="Supr" disabled={locked} onClick={onRemove} />
      <Separator />
      <BarButton
        icon="flip-horizontal-2"
        iconClass="rotate-90"
        label="Voltear ↔"
        disabled={locked}
        onClick={() => chosen.flip("x")}
      />
      <BarButton icon="flip-horizontal-2" label="Voltear ↕" disabled={locked} onClick={() => chosen.flip("y")} />
    </div>
  );
}

const Separator = () => <span aria-hidden className="w-px h-5 mx-1 bg-muted/40" />;

function BarButton({
  icon,
  iconClass = "",
  label,
  shortcut,
  disabled,
  onClick,
}: {
  icon: string;
  iconClass?: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="parent-clic-btn grid place-items-center size-10 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
    >
      <UseSvg
        icon={icon}
        titleSvg={shortcut ? `${label} (${shortcut})` : label}
        pathSpray="/svg/layers-and-objects.svg"
        className={`size-5 clic-btn ${iconClass}`}
      />
    </button>
  );
}
