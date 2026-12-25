// Lo marcado con Seleccionar o Lazo en Pixel Art, y qué se puede hacer con ello.
import { boundsOf, type Color, type Rect } from "@dottosora/core";
import type { Cell } from "@dottosora/pixel";
import type { Clip, Clipboard } from "../clip";
import type { DocEditor } from "../editor";
import { getCell, paintCells, paintPixels, type PixelDoc } from "./doc";

export type PixelCell = Cell & { color: Color };

/**
 * Lo marcado, "levantado" del dibujo: base es lo que hay debajo. Así, al moverlo
 * varias veces seguidas (o tras pegar), no se come lo que tapa por el camino.
 */
type Lift = {
  /** El dibujo con lo levantado puesto. Si ya no es el actual, no vale */
  doc: PixelDoc;
  base: PixelDoc;
  pixels: PixelCell[];
};

/** La comparten Seleccionar, Lazo y el panel. cells siempre se cambia entero */
export type Marks = { cells: ReadonlyMap<string, Cell>; lift: Lift | null };

export const createMarks = (): Marks => ({ cells: new Map(), lift: null });

export const keyOf = (c: Cell) => `${c.x},${c.y}`;
export const markCells = (cells: Iterable<Cell>) =>
  new Map([...cells].map(({ x, y }) => [`${x},${y}`, { x, y }] as const));

export function liftMarks(doc: PixelDoc, marks: Marks): Lift {
  if (marks.lift?.doc === doc) return marks.lift;
  const cells = [...marks.cells.values()];
  const pixels = cells.flatMap((c) => {
    const color = getCell(doc, c);
    return color ? [{ ...c, color }] : []; // lo transparente no tapa lo de debajo
  });
  return { doc, base: paintCells(doc, cells, null), pixels };
}

export type PixelObjects = ReturnType<typeof createPixelObjects>;

/** limit: el color más parecido que permite la paleta del dibujo */
export function createPixelObjects(
  editor: DocEditor<PixelDoc>,
  marks: Marks,
  limit: (color: Color) => Color,
) {
  let cache: { cells: Marks["cells"]; bounds: Rect | null } | null = null;

  /** Zona marcada, en celdas. El mismo objeto mientras no cambie: React lo compara */
  const bounds = (): Rect | null => {
    if (cache?.cells !== marks.cells) {
      const b = boundsOf([...marks.cells.values()]);
      cache = { cells: marks.cells, bounds: b && { ...b, width: b.width + 1, height: b.height + 1 } };
    }
    return cache.bounds;
  };

  /** Deja pixels sobre base y los marca, sueltos para seguir moviéndolos */
  const place = (base: PixelDoc, pixels: PixelCell[], cells: Iterable<Cell>, group?: string) => {
    const doc = paintPixels(base, pixels);
    marks.cells = markCells(cells);
    marks.lift = { doc, base, pixels };
    editor.commit(doc, group);
  };

  /** Cambia de sitio cada celda marcada (una puede dar varias) */
  const transform = (to: (c: Cell, b: Rect) => Cell[]) => {
    const b = bounds();
    if (!b) return;
    const { base, pixels } = liftMarks(editor.doc(), marks);
    place(
      base,
      pixels.flatMap((p) => to(p, b).map((c) => ({ ...c, color: p.color }))),
      [...marks.cells.values()].flatMap((c) => to(c, b)),
    );
  };

  const clear = () => {
    marks.cells = new Map();
    marks.lift = null;
  };

  const shifted = (pixels: PixelCell[], dx: number, dy: number) =>
    pixels.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));

  const clipboard: Clipboard = {
    selectAll() {
      const { grid, origin } = editor.doc();
      const cells: Cell[] = [];
      for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) cells.push({ x: x + origin.x, y: y + origin.y });
      }
      marks.cells = markCells(cells);
      marks.lift = null;
      editor.redraw();
    },
    copy() {
      const { pixels } = liftMarks(editor.doc(), marks);
      return pixels.length > 0 ? { kind: "pixels", cells: pixels } : null;
    },
    paste(clip: Clip) {
      if (clip.kind !== "pixels") return false;
      const b = boundsOf(clip.cells);
      if (!b) return false;
      // En el centro de lo que se ve
      const view = editor.visible();
      const dx = Math.round(view.x + view.width / 2 - b.x - (b.width + 1) / 2);
      const dy = Math.round(view.y + view.height / 2 - b.y - (b.height + 1) / 2);
      const cells = shifted(clip.cells, dx, dy).map((c) => ({ ...c, color: limit(c.color) }));
      place(editor.doc(), cells, cells);
      return true;
    },
    duplicate() {
      const { pixels } = liftMarks(editor.doc(), marks);
      const copies = shifted(pixels, 1, 1);
      if (copies.length > 0) place(editor.doc(), copies, copies);
    },
    remove() {
      const { base } = liftMarks(editor.doc(), marks);
      clear();
      editor.commit(base);
    },
  };

  return {
    ...clipboard,
    bounds,
    /** Color de la primera celda pintada de lo marcado. null = no hay ninguna */
    color: (): Color | null => liftMarks(editor.doc(), marks).pixels[0]?.color ?? null,
    /** A todas las celdas pintadas de lo marcado; las vacías siguen vacías */
    setColor(color: Color) {
      const { base, pixels } = liftMarks(editor.doc(), marks);
      if (pixels.length === 0) return;
      const next = limit(color);
      place(base, pixels.map((p) => ({ ...p, color: next })), [...marks.cells.values()], "color");
    },
    flip: (axis: "x" | "y") =>
      transform((c, b) => [
        axis === "x"
          ? { x: 2 * b.x + b.width - 1 - c.x, y: c.y }
          : { x: c.x, y: 2 * b.y + b.height - 1 - c.y },
      ]),
    /** Un cuarto de vuelta, en el sentido del reloj */
    rotate: () =>
      transform((c, b) => {
        // Alrededor del centro: ancho y alto se cambian
        const x = b.x + Math.trunc((b.width - b.height) / 2);
        const y = b.y + Math.trunc((b.height - b.width) / 2);
        return [{ x: x + b.height - 1 - (c.y - b.y), y: y + c.x - b.x }];
      }),
    /** El doble de grande: cada celda pasa a ser 2 × 2 */
    double: () =>
      transform((c, b) => {
        const x = b.x + (c.x - b.x) * 2, y = b.y + (c.y - b.y) * 2;
        return [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }];
      }),
    /** Borde de 1 celda alrededor de lo dibujado dentro de la zona */
    outline(color: Color) {
      const doc = editor.doc();
      const { pixels } = liftMarks(doc, marks);
      const around = pixels.flatMap(({ x, y }) => [
        { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 },
      ]);
      const border = around.filter((c) => getCell(doc, c) === null);
      if (border.length === 0) return;
      marks.cells = markCells([...marks.cells.values(), ...border]);
      marks.lift = null;
      editor.commit(paintCells(doc, border, color));
    },
  };
}
