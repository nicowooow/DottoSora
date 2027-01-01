// Textos con fórmulas en LaTeX. MathJax da el SVG de cada una; aquí se pasa a curvas
// de canvas (nítidas a cualquier zoom). Dónde va cada una lo dice text-layout.ts.
//   "x^2 + 1"              → todo es fórmula, una por línea
//   "El área es $\pi r^2$" → solo lo que va entre $...$ ($$...$$ = en grande)
import type { formulaToSvg, SvgNode } from "./formula-engine";
import { notifyLoaded } from "./images";

type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];
type Look = {
  /** null = el del texto */
  fill: string | null | "none";
  stroke: string | null | "none";
  lineWidth: number;
  dash: number[];
  roundCap: boolean;
  clip: Path2D | null;
};
type Item = Look & ({ path: Path2D } | { letters: string; font: string; matrix: Matrix });
/** Medidas en milésimas del tamaño de letra */
export type Formula = {
  items: Item[];
  width: number;
  /** Por encima y por debajo de la línea en que se apoya la letra */
  ascent: number;
  descent: number;
  markup: string;
};

// ---------- Cargar MathJax ----------

let toSvg: typeof formulaToSvg | null = null;
let loading: Promise<void> | null = null;

/** Termina cuando se pueden pintar. Si no se puede cargar, se queda el código a la vista */
export const loadFormulas = (): Promise<void> =>
  (loading ??= import("./formula-engine").then(
    (engine) => {
      toSvg = engine.formulaToSvg;
      notifyLoaded();
    },
    () => {},
  ));

const MAX_KEPT = 500;
const made = new Map<string, Formula | { error: string }>();

export function makeFormula(tex: string, display: boolean): Formula | { error: string } {
  const key = `${display} ${tex}`;
  let formula = made.get(key);
  if (!formula) {
    try {
      const { node, markup } = toSvg!(tex, display);
      const [x, top, width, height] = node.attributes.viewBox.split(" ").map(Number);
      formula = { items: toItems(node, -x), width, ascent: -top, descent: top + height, markup };
    } catch (error) {
      // El error de MathJax no es un Error, pero trae su message
      formula = { error: (error as { message?: string }).message ?? String(error) };
    }
    if (made.size >= MAX_KEPT) made.clear();
    made.set(key, formula);
  }
  return formula;
}

// ---------- SVG → canvas ----------

const multiply = ([a, b, c, d, e, f]: Matrix, [A, B, C, D, E, F]: Matrix): Matrix => [
  a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f,
];

function parseTransform(text = ""): Matrix {
  let matrix: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name, list] of text.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = list.trim().split(/[\s,]+/).map(Number);
    if (name === "translate") matrix = multiply(matrix, [1, 0, 0, 1, n[0], n[1] ?? 0]);
    else if (name === "scale") matrix = multiply(matrix, [n[0], 0, 0, n[1] ?? n[0], 0, 0]);
    else if (name === "matrix") matrix = multiply(matrix, n as Matrix);
    else if (name === "rotate") {
      const angle = (n[0] * Math.PI) / 180, cos = Math.cos(angle), sin = Math.sin(angle);
      const [x, y] = [n[1] ?? 0, n[2] ?? 0];
      matrix = multiply(matrix, [cos, sin, -sin, cos, x - x * cos + y * sin, y - x * sin - y * cos]);
    }
  }
  return matrix;
}

function moved(path: Path2D, matrix: Matrix) {
  const out = new Path2D();
  out.addPath(path, new DOMMatrix(matrix));
  return out;
}

function shapeOf({ kind, attributes: a }: SvgNode): Path2D | null {
  const n = (name: string) => Number(a[name] ?? 0);
  if (kind === "path") return new Path2D(a.d);
  const path = new Path2D();
  if (kind === "rect") path.rect(n("x"), n("y"), n("width"), n("height"));
  else if (kind === "line") {
    path.moveTo(n("x1"), n("y1"));
    path.lineTo(n("x2"), n("y2"));
  } else if (kind === "ellipse") path.ellipse(n("cx"), n("cy"), n("rx"), n("ry"), 0, 0, Math.PI * 2);
  else if (kind === "polygon") return new Path2D(`M ${a.points} Z`);
  else return null;
  return path;
}

function toItems(root: SvgNode, dx: number): Item[] {
  const items: Item[] = [];
  const paintOf = (value: string | undefined, old: string | null) =>
    value === undefined ? old : value === "currentColor" ? null : value;

  const visit = (node: SvgNode, parent: Matrix, inherited: Look) => {
    const a = node.attributes;
    let matrix = multiply(parent, parseTransform(a.transform));
    const scale = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]));
    const look: Look = {
      ...inherited,
      fill: paintOf(a.fill, inherited.fill),
      stroke: paintOf(a.stroke, inherited.stroke),
      ...(a["stroke-width"] !== undefined && { lineWidth: parseFloat(a["stroke-width"]) * scale }),
      ...(a["stroke-dasharray"] && { dash: a["stroke-dasharray"].split(/[\s,]+/).map((n) => Number(n) * scale) }),
      ...(a["stroke-linecap"] && { roundCap: a["stroke-linecap"] === "round" }),
    };
    if (node.kind === "svg" && node !== root) {
      // Un trozo de llave o de flecha que se estira: solo se ve lo que cae en su caja
      const [x, y, width, height] = (a.viewBox ?? `0 0 ${a.width} ${a.height}`).split(" ").map(Number);
      const zoom = Math.min(Number(a.width) / width, Number(a.height) / height) || 1;
      matrix = multiply(matrix, [
        zoom, 0, 0, zoom,
        Number(a.x ?? 0) + (Number(a.width) - width * zoom) / 2 - x * zoom,
        Number(a.y ?? 0) + (Number(a.height) - height * zoom) / 2 - y * zoom,
      ]);
      const box = new Path2D();
      box.rect(x, y, width, height);
      look.clip = moved(box, matrix);
    }
    if (node.kind === "text") {
      const letters = node.children.map((child) => child.text).join("");
      const style = `${a["font-style"] ?? ""} ${a["font-weight"] ?? ""}`;
      items.push({ ...look, letters, font: `${style} ${a["font-size"]} ${a["font-family"] ?? "serif"}`.trim(), matrix });
      return;
    }
    const shape = shapeOf(node);
    if (shape) items.push({ ...look, path: moved(shape, matrix) });
    for (const child of node.children) visit(child, matrix, look);
  };
  visit(root, [1, 0, 0, 1, dx, 0], {
    fill: null, stroke: null, lineWidth: 0, dash: [], roundCap: false, clip: null,
  });
  return items;
}

export function drawFormula(ctx: CanvasRenderingContext2D, { items }: Formula, color: string) {
  for (const item of items) {
    ctx.save();
    if (item.clip) ctx.clip(item.clip);
    ctx.fillStyle = ctx.strokeStyle = color; // si el de \color no existe, queda este
    if (item.fill) ctx.fillStyle = item.fill;
    if (item.stroke) ctx.strokeStyle = item.stroke;
    if ("letters" in item) {
      ctx.transform(...item.matrix);
      ctx.font = item.font;
      ctx.textBaseline = "alphabetic";
      ctx.fillText(item.letters, 0, 0);
    } else {
      if (item.fill !== "none") ctx.fill(item.path);
      if (item.stroke !== "none" && item.lineWidth > 0) {
        ctx.lineWidth = item.lineWidth;
        ctx.setLineDash(item.dash);
        ctx.lineCap = item.roundCap ? "round" : "butt";
        ctx.stroke(item.path);
      }
    }
    ctx.restore();
  }
}

// ---------- Texto y fórmulas juntos ----------

type Piece = { text: string } | { tex: string; display: boolean };

const MATH =
  /\\\$|\$\$([\s\S]+?)\$\$|(?<!\\)\\\[([\s\S]+?)\\\]|(?<!\\)\\\(([\s\S]+?)\\\)|\$((?:\\[\s\S]|[^$\\])+?)\$/g;

/** Las líneas, cada una con sus trozos. null = MathJax aún no ha llegado */
export function splitMath(text: string): Piece[][] | null {
  if (toSvg) return split(text);
  void loadFormulas(); // al llegar se repinta
  return null;
}

function split(text: string): Piece[][] {
  const matches = [...text.matchAll(MATH)];
  if (!matches.some((m) => m[0] !== "\\$")) {
    // Sin $: todo es fórmula. Un \begin{...} puede ocupar varias líneas
    const lines = text.includes("\\begin") ? [text] : text.split("\n");
    return lines.map((tex) => (tex.trim() ? [{ tex, display: true }] : []));
  }
  const rows: Piece[][] = [[]];
  const addText = (value: string) =>
    value.split("\n").forEach((part, i) => {
      if (i > 0) rows.push([]);
      if (part) rows.at(-1)!.push({ text: part });
    });
  let end = 0;
  for (const m of matches) {
    addText(text.slice(end, m.index));
    end = m.index + m[0].length;
    const tex = m[1] ?? m[2] ?? m[3] ?? m[4];
    if (tex === undefined) addText("$"); // \$
    else rows.at(-1)!.push({ tex, display: m[1] !== undefined || m[2] !== undefined });
  }
  addText(text.slice(end));
  return rows;
}

/** Qué está mal escrito, según MathJax (en inglés). null = nada */
export async function formulaError(text: string): Promise<string | null> {
  await loadFormulas();
  if (!toSvg) return "no se pudo cargar MathJax";
  for (const piece of split(text).flat()) {
    if (!("tex" in piece)) continue;
    const formula = makeFormula(piece.tex, piece.display);
    if ("error" in formula) return formula.error;
  }
  return null;
}
