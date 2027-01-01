// Guardar algo ya dibujado para reutilizarlo en cualquier hoja («Mis piezas»).
import type { Clip } from "@dottosora/tools";
import { addMaterial, ownPieces } from "./library";

function freeName(clip: Clip) {
  const used = new Set(ownPieces(clip.kind === "pixels" ? "pixel-art" : "canvas").map((m) => m.name));
  let n = used.size + 1;
  while (used.has(`Pieza ${n}`)) n++;
  return `Pieza ${n}`;
}

/** Devuelve con qué nombre quedó. Falla si no cabe */
export async function savePiece({ clip, background, name = freeName(clip) }: { clip: Clip; background: string; name?: string }) {
  await addMaterial({
    id: crypto.randomUUID(),
    kind: "piece",
    name,
    mode: "all",
    createdAt: Date.now(),
    clip: asOne(clip),
    background,
  });
  return name;
}

/** En un solo grupo: al ponerla se elige y se mueve entera */
function asOne(clip: Clip): Clip {
  if (clip.kind === "pixels" || clip.elements.length < 2) return clip;
  const group = crypto.randomUUID();
  return { ...clip, elements: clip.elements.map((el) => ({ ...el, group })) };
}
