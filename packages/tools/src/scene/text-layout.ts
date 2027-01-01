// Dónde va cada trozo de un texto: salto de línea automático, alineación, partes
// con otro aspecto y fórmulas. Lo usan el canvas, el SVG y las medidas: así los
// tres dicen lo mismo.
import type { Color } from "@dottosora/core";
import type { TextElement } from "./elements";
import { drawFormula, makeFormula, splitMath, type Formula } from "./formula";
import { onImageLoad } from "./images";
import { spanPieces } from "./text-spans";
import { measureText, TEXT_LINE_HEIGHT, textFont, topToBaseline } from "./text-font";

export type TextLook = Pick<TextElement, "size" | "font" | "bold" | "italic"> & { color: Color };
type Atom = { look: TextLook; width: number } & ({ text: string } | { formula: Formula });
/** x y baseline, desde la esquina del texto */
export type TextPart = Atom & { x: number; baseline: number };
export type TextLayout = { width: number; height: number; parts: TextPart[] };

// Los elementos no se modifican: vale hasta que llegue una letra o MathJax
let kept = new WeakMap<TextElement, TextLayout>();
/** Hay que volver a medir: ha cambiado alguna letra */
export const forgetLayouts = () => {
  kept = new WeakMap();
};
onImageLoad(forgetLayouts);
document.fonts.addEventListener("loadingdone", forgetLayouts);

export function layoutText(el: TextElement): TextLayout {
  let layout = kept.get(el);
  if (!layout) kept.set(el, (layout = makeLayout(el)));
  return layout;
}

const textAtom = (text: string, look: TextLook): Atom => ({
  text, look, width: measureText(text, textFont(look)).width,
});

function makeLayout(el: TextElement): TextLayout {
  const base: TextLook = {
    size: el.size, font: el.font, bold: el.bold, italic: el.italic, color: el.color,
  };
  const maxWidth = el.maxWidth || 0;
  const math = el.latex ? splitMath(el.text) : null; // null = MathJax aún no ha llegado
  const written = math ? mathRows(math, base) : textRows(el, base);
  const rows = maxWidth > 0 ? written.flatMap((row) => wrap(row, maxWidth)) : written;

  const lineHeight = el.lineHeight ?? TEXT_LINE_HEIGHT;
  const widths = rows.map((row) => row.reduce((sum, atom) => sum + atom.width, 0));
  // Con ancho máximo, la caja mide eso aunque sobre sitio
  const width = Math.max(maxWidth, ...widths);
  const parts: TextPart[] = [];
  let y = 0;
  rows.forEach((row, i) => {
    const { ascent, height } = math ? mathLine(row, base, lineHeight) : textLine(row, base, lineHeight);
    let x = el.align === "center" ? (width - widths[i]) / 2 : el.align === "right" ? width - widths[i] : 0;
    for (const atom of row) {
      parts.push({ ...atom, x, baseline: y + ascent });
      x += atom.width;
    }
    y += height;
  });
  return { width, height: y, parts };
}

// ---------- Líneas ----------

/** Las líneas como se escribieron, cada una en trozos del mismo aspecto */
function textRows(el: TextElement, base: TextLook): Atom[][] {
  const rows: Atom[][] = [[]];
  for (const { from, to, color = base.color, bold = base.bold, size = base.size } of spanPieces(el.text.length, el.spans)) {
    const look = { ...base, color, bold, size };
    el.text.slice(from, to).split("\n").forEach((text, i) => {
      if (i > 0) rows.push([]);
      if (text) rows.at(-1)!.push(textAtom(text, look));
    });
  }
  return rows;
}

function mathRows(rows: NonNullable<ReturnType<typeof splitMath>>, look: TextLook): Atom[][] {
  return rows.map((row) =>
    row.map((piece): Atom => {
      if (!("tex" in piece)) return textAtom(piece.text, look);
      const formula = makeFormula(look.bold ? `\\boldsymbol{${piece.tex}}` : piece.tex, piece.display);
      // Mal escrita: se queda el código, para poder corregirlo
      return "error" in formula
        ? textAtom(piece.tex.replace(/\s+/g, " "), look)
        : { formula, look, width: (formula.width * look.size) / 1000 };
    }),
  );
}

type Line = { /** De arriba a donde se apoya la letra */ ascent: number; height: number };

function textLine(row: Atom[], base: TextLook, lineHeight: number): Line {
  const looks = row.length > 0 ? row.map((atom) => atom.look) : [base];
  return {
    ascent: Math.max(...looks.map((look) => topToBaseline(textFont(look)))),
    height: Math.max(...looks.map((look) => look.size)) * lineHeight,
  };
}

function mathLine(row: Atom[], base: TextLook, lineHeight: number): Line {
  const { size } = base;
  if (row.length === 0) return { ascent: size * lineHeight, height: size * lineHeight };
  const line = measureText("x", textFont(base));
  const high = line.fontBoundingBoxAscent, low = line.fontBoundingBoxDescent;
  const spare = (size * lineHeight - high - low) / 2;
  let ascent = 0, descent = 0;
  for (const atom of row) {
    const isMath = "formula" in atom;
    ascent = Math.max(ascent, isMath ? (atom.formula.ascent / 1000 + 0.1) * size : high + spare);
    descent = Math.max(descent, isMath ? (atom.formula.descent / 1000 + 0.1) * size : low + spare);
  }
  return { ascent, height: ascent + descent };
}

// ---------- Salto de línea automático ----------

/** Parte una línea en las que hagan falta. Una palabra que no cabe entera se corta */
function wrap(row: Atom[], maxWidth: number): Atom[][] {
  const lines: Atom[][] = [[]];
  let x = 0;
  let hasWord = false;
  const add = (atom: Atom) => {
    lines.at(-1)!.push(atom);
    x += atom.width;
  };
  const newLine = () => {
    lines.push([]);
    x = 0;
    hasWord = false;
  };
  for (const { space, atoms } of wordsOf(row)) {
    const width = atoms.reduce((sum, atom) => sum + atom.width, 0);
    if (space) {
      // Al principio solo cuentan los que se escribieron para dejar sangría
      if (hasWord || lines.length === 1) atoms.forEach(add);
      continue;
    }
    if (hasWord && x + width > maxWidth) newLine();
    if (x + width <= maxWidth) atoms.forEach(add);
    else {
      for (const atom of atoms) {
        for (const piece of "text" in atom ? [...atom.text].map((c) => textAtom(c, atom.look)) : [atom]) {
          if (hasWord && x + piece.width > maxWidth) newLine();
          add(piece);
          hasWord = true;
        }
      }
    }
    hasWord = true;
  }
  return lines.map(joined);
}

/** Palabras y huecos. Una palabra puede tener partes de distinto aspecto */
function wordsOf(row: Atom[]) {
  const words: { space: boolean; atoms: Atom[] }[] = [];
  for (const atom of row) {
    const pieces = "text" in atom
      ? atom.text.split(/(\s+)/).filter(Boolean).map((text) => textAtom(text, atom.look))
      : [atom];
    for (const piece of pieces) {
      const space = "text" in piece && !piece.text.trim();
      const last = words.at(-1);
      if (last?.space === space) last.atoms.push(piece);
      else words.push({ space, atoms: [piece] });
    }
  }
  return words;
}

/** Sin los huecos del final, y los trozos iguales en uno: menos que pintar */
function joined(line: Atom[]): Atom[] {
  const end = line.findLastIndex((atom) => !("text" in atom) || atom.text.trim());
  const out: Atom[] = [];
  for (const atom of line.slice(0, end + 1)) {
    const last = out.at(-1);
    if (last && "text" in last && "text" in atom && last.look === atom.look) {
      out[out.length - 1] = textAtom(last.text + atom.text, atom.look);
    } else out.push(atom);
  }
  return out;
}

// ---------- Pintar ----------

export function drawText(ctx: CanvasRenderingContext2D, el: TextElement) {
  for (const part of layoutText(el).parts) {
    const x = el.x + part.x, y = el.y + part.baseline;
    if ("text" in part) {
      ctx.font = textFont(part.look);
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = part.look.color;
      ctx.fillText(part.text, x, y);
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(part.look.size / 1000, part.look.size / 1000);
      drawFormula(ctx, part.formula, part.look.color);
      ctx.restore();
    }
  }
}
