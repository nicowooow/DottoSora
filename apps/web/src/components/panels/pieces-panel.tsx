// Mis piezas: lo guardado para reutilizar. Pulsar una la pone en el dibujo.
import { useState } from "react";
import EditableText from "@components/inputs/editable-text";
import { IconButton } from "@components/ui/icon-button";
import { PiecePreview } from "@components/ui/piece-preview";
import { MenuItem, PopoverMenu } from "@components/ui/popover-menu";
import { changeMaterial, removeMaterial, useMaterials } from "@/materials/library";
import type { PieceMaterial } from "@/materials/types";
import type { Mode } from "@/project/types";
import { useBusy } from "@utils/use-busy";

export default function PiecesPanel({
  mode,
  onPut,
  onKeep,
}: {
  mode: Mode;
  onPut: (piece: PieceMaterial) => void;
  /** Guardar lo elegido en el dibujo */
  onKeep: () => Promise<void>;
}) {
  const pieces = useMaterials("piece", mode);
  const [busy, run] = useBusy();
  const [error, setError] = useState(false);
  const change = (saving: Promise<void>) =>
    void saving.then(() => setError(false), () => setError(true));

  return (
    <>
      <div>
        <IconButton
          icon="bookmark-plus"
          pathSpray="/svg/layers-and-objects.svg"
          busy={busy}
          onClick={() => void run(onKeep)}
        >
          Guardar lo elegido
        </IconButton>
      </div>
      {error && <p role="alert" className="text-sm text-error">No se pudo guardar el cambio.</p>}
      {pieces.length === 0 && (
        <p className="text-xs text-muted">
          Aún no hay ninguna. Elige algo con Seleccionar y guárdalo: lo tendrás en todos tus dibujos.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-2">
        {pieces.toReversed().map((piece) => (
          <li key={piece.id} className="min-w-0 flex flex-col border-2 border-deep">
            <button
              type="button"
              title={`Poner ${piece.name}`}
              aria-label={`Poner ${piece.name}`}
              onClick={() => onPut(piece)}
              className="cursor-pointer outline-none hover:brightness-110 focus-visible:outline-2 focus-visible:outline-glow"
            >
              <PiecePreview piece={piece} className="block w-full h-20 p-1" />
            </button>
            <div className="flex items-center gap-1 p-1">
              <EditableText
                label={`Nombre: ${piece.name}`}
                value={piece.name}
                className="min-w-0 flex-1 text-sm truncate"
                onCommit={(name) => change(changeMaterial(piece.id, { name }))}
              />
              <PopoverMenu
                label={`Opciones: ${piece.name}`}
                button="⋯"
                className="px-1 text-xl leading-none text-muted hover:text-fg"
              >
                <MenuItem confirm="¿Seguro? No se puede deshacer" onClick={() => change(removeMaterial(piece.id))}>
                  Eliminar pieza
                </MenuItem>
              </PopoverMenu>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
