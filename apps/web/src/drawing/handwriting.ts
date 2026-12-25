// Leer lo escrito a mano. Lo hace Windows, así que solo va en la app de escritorio.
import type { StrokeElement } from "@dottosora/tools";
import { callDesktop, isDesktop } from "@utils/desktop";

export const canReadHandwriting = isDesktop;

/** De más a menos probable. Vacío = no se entiende */
export async function readHandwriting(strokes: StrokeElement[]): Promise<string[]> {
  // La presión no cuenta. Con dos decimales sobra y se manda la mitad
  const round = (n: number) => Math.round(n * 100) / 100;
  const found = await callDesktop<string[]>("handwriting_to_text", {
    strokes: strokes.map((el) => el.points.map(({ x, y }) => [round(x), round(y)])),
  });
  return found.map((text) => text.trim()).filter(Boolean);
}

/** ¿De verdad escribía, o era un dibujo? Windows le ve letras a casi todo */
export function looksWritten(text: string, strokes: StrokeElement[]) {
  const letters = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  const symbols = text.replace(/\s/g, "").length - letters;
  // Una letra lleva como mucho 4 trazos. Con uno solo, algo escrito de corrido
  return letters >= (strokes.length === 1 ? 3 : 2) && symbols <= letters / 3 && strokes.length <= letters * 4;
}
