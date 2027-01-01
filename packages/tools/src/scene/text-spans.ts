// Partes de un texto con su propio color, grosor o tamaño. Se guardan aparte del
// texto, diciendo de qué letra a qué letra van.
import type { Color } from "@dottosora/core";

/** Lo que no diga es como el resto del texto */
export type SpanLook = { color?: Color; bold?: boolean; size?: number };
/** De la letra from a la to (sin contarla) */
export type TextSpan = SpanLook & { from: number; to: number };

/** El texto entero en trozos seguidos, cada uno con lo que cambia (nada, en los normales) */
export function spanPieces(length: number, spans: TextSpan[] = []): TextSpan[] {
  const inside = (n: number) => Math.min(length, Math.max(0, n));
  const edges = [...new Set([0, length, ...spans.flatMap((s) => [inside(s.from), inside(s.to)])])].sort((a, b) => a - b);
  const pieces: TextSpan[] = [];
  for (let i = 1; i < edges.length; i++) {
    const from = edges[i - 1], to = edges[i];
    const look: SpanLook = {};
    for (const s of spans) {
      if (s.from > from || s.to < to) continue;
      if (s.color !== undefined) look.color = s.color;
      if (s.bold !== undefined) look.bold = s.bold;
      if (s.size !== undefined) look.size = s.size;
    }
    const last = pieces.at(-1);
    if (last && last.color === look.color && last.bold === look.bold && last.size === look.size) last.to = to;
    else pieces.push({ from, to, ...look });
  }
  return pieces;
}

/** Sin trozos vacíos ni iguales al resto. undefined = ninguno */
function tidy(length: number, spans: TextSpan[]): TextSpan[] | undefined {
  const kept = spanPieces(length, spans).filter(
    (s) => s.color !== undefined || s.bold !== undefined || s.size !== undefined,
  );
  return kept.length > 0 ? kept : undefined;
}

/** Cambia un trozo. look null = que vuelva a ser como el resto */
export function changeSpan(
  length: number,
  spans: TextSpan[] = [],
  { from, to }: { from: number; to: number },
  look: SpanLook | null,
): TextSpan[] | undefined {
  if (look) return tidy(length, [...spans, { from, to, ...look }]);
  const outside = spans.flatMap((s) => [
    { ...s, to: Math.min(s.to, from) },
    { ...s, from: Math.max(s.from, to) },
  ]);
  return tidy(length, outside.filter((s) => s.to > s.from));
}

/** Al cambiar lo escrito, cada parte sigue sobre sus mismas letras */
export function moveSpans(spans: TextSpan[] | undefined, old: string, next: string) {
  if (!spans || old === next) return spans;
  const edits = editsOf(old, next);
  /** Lo que va antes de un cambio no lo cuenta; lo cambiado entero por otra cosa, sí */
  const move = (at: number, isEnd: boolean) => {
    let by = 0;
    for (const e of edits) {
      if (at < e.from || (isEnd && at === e.from)) break;
      if (at < e.to) return e.newFrom;
      by = e.newTo - e.to;
    }
    return at + by;
  };
  return tidy(
    next.length,
    spans.map((s) => ({ ...s, from: move(s.from, false), to: move(s.to, true) })).filter((s) => s.to > s.from),
  );
}

/** De la letra from a la to del texto viejo → de newFrom a newTo en el nuevo */
type Edit = { from: number; to: number; newFrom: number; newTo: number };

function editsOf(old: string, next: string): Edit[] {
  const edits: Edit[] = [];
  let from = 0, newFrom = 0;
  /** Lo que hay hasta la siguiente palabra igual, sin las letras iguales de los lados */
  const gap = (to: number, newTo: number) => {
    while (from < to && newFrom < newTo && old[from] === next[newFrom]) from++, newFrom++;
    while (from < to && newFrom < newTo && old[to - 1] === next[newTo - 1]) to--, newTo--;
    if (from < to || newFrom < newTo) edits.push({ from, to, newFrom, newTo });
  };
  for (const [a, b, length] of sameWords(old, next)) {
    gap(a, b);
    from = a + length;
    newFrom = b + length;
  }
  gap(old.length, next.length);
  return edits;
}

/** Las palabras que siguen estando, en el mismo orden: dónde estaban, dónde están y cuánto miden */
function sameWords(old: string, next: string): [number, number, number][] {
  const a = [...old.matchAll(/\S+/g)], b = [...next.matchAll(/\S+/g)];
  const wide = b.length + 1;
  if (a.length * b.length > 4_000_000) return []; // tardaría: se miran solo los lados
  // best[i][j] = cuántas coinciden desde la i de una y la j de la otra
  const best = new Uint16Array((a.length + 1) * wide);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i * wide + j] = a[i][0] === b[j][0]
        ? best[(i + 1) * wide + j + 1] + 1
        : Math.max(best[(i + 1) * wide + j], best[i * wide + j + 1]);
    }
  }
  const same: [number, number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i][0] === b[j][0]) same.push([a[i++].index, b[j].index, b[j++][0].length]);
    else if (best[(i + 1) * wide + j] >= best[i * wide + j + 1]) i++;
    else j++;
  }
  return same;
}

export const scaleSpans = (spans: TextSpan[] | undefined, by: number) =>
  spans?.map((s) => (s.size === undefined ? s : { ...s, size: s.size * by }));
