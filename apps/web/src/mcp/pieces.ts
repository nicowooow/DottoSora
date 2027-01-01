// Las piezas que ha guardado la persona, para la IA.
import { elementBounds, type Clip, type SceneElement } from "@dottosora/tools";
import { boundsOf, unionRects } from "@dottosora/core";
import { ownPieces } from "@/materials/library";
import { savePiece } from "@/materials/pieces";
import type { Mode } from "@/project/types";
import { loadSceneAssets } from "@/project/paint-project";
import { getApp, getDrawing, ToolError } from "./app";
import { byIds, elementsOf, needsLayer, readRect } from "./drawing-parts";
import { ADD, DRAWING, json, LOOK, round, schema, string, type Tool } from "./tool";
import { text } from "./values";

export function findPiece(wanted: string, mode: Mode) {
  const all = ownPieces(mode);
  const same = (name: string) => name.toLowerCase() === wanted.trim().toLowerCase();
  const byId = all.find((m) => m.id === wanted);
  const found = byId ? [byId] : all.filter((m) => same(m.name));
  if (found.length === 1) return found[0];
  throw new ToolError(
    found.length > 1
      ? `Hay ${found.length} piezas «${wanted}»: usa su id. Mira list_pieces.`
      : `No hay ninguna pieza «${wanted}» que valga en este dibujo. Mira list_pieces.`,
  );
}

async function sizeOf(clip: Clip) {
  if (clip.kind === "pixels") {
    const b = boundsOf(clip.cells)!;
    return { width: b.width + 1, height: b.height + 1 };
  }
  await loadSceneAssets(clip.elements);
  return unionRects(clip.elements.map(elementBounds))!;
}

export const PIECE_TOOLS: Tool[] = [
  {
    name: "list_pieces",
    title: "Ver las piezas guardadas",
    description:
      "Lo que la persona ha guardado para reutilizar en cualquier dibujo, y lo que mide. Se pone con draw, { type: \"piece\", name, x, y }, o con pieces en draw_pixels. Da las que valen en el dibujo abierto.",
    inputSchema: schema({}),
    annotations: LOOK,
    run: async () => {
      const mode: Mode = getApp().project?.mode ?? "canvas";
      const pieces = await Promise.all(ownPieces(mode).map(async ({ id, name, clip }) => {
        const { width, height } = await sizeOf(clip);
        const texts = clip.kind === "scene" ? clip.elements.flatMap((el) => (el.type === "text" ? [el.text] : [])) : [];
        return { id, name, size: [round(width), round(height)], ...(texts.length > 0 && { texts }) };
      }));
      return pieces.length > 0 ? json(pieces) : "No hay ninguna pieza guardada que valga en este dibujo.";
    },
  },
  {
    name: "save_piece",
    title: "Guardar una pieza",
    description:
      "Guarda algo del dibujo abierto para reutilizarlo en cualquier otro. Queda en «Mis piezas», donde la persona también la usa. Hazlo solo si la persona quiere. No se deshace con undo.",
    inputSchema: schema(
      {
        ...DRAWING,
        name: string("Con este nombre se usará. No puede estar repetido"),
        ids: { type: "array", items: { type: "string" }, description: "Canvas y Vectorial: los elementos, o grupos, que la forman" },
        region: { type: "array", items: { type: "number" }, description: "Pixel Art: [x, y, ancho, alto] de la zona, en celdas" },
        layer: string("Pixel Art: de qué capa. Sin valor: la activa"),
      },
      ["name"],
    ),
    annotations: ADD,
    run: async (args) => {
      const drawing = await getDrawing(args.drawingId);
      const { mode } = drawing.project;
      const name = text(args, "name").trim().slice(0, 200);
      if (ownPieces(mode).some((m) => m.name.toLowerCase() === name.toLowerCase())) {
        throw new ToolError(`Ya hay una pieza «${name}». Usa otro nombre.`);
      }
      const clip: Clip = mode === "pixel-art"
        ? { kind: "pixels", cells: cellsOf(drawing, args) }
        : { kind: "scene", elements: pick(drawing, args) };
      await savePiece({ name, clip, background: drawing.layers.state().background });
      return `Guardada la pieza «${name}».`;
    },
  },
];

type Drawing = Awaited<ReturnType<typeof getDrawing>>;

/** Vale también lo bloqueado: solo se copia */
function pick(drawing: Drawing, args: Record<string, unknown>): SceneElement[] {
  const found = byIds(elementsOf(drawing).flatMap((l) => l.content), args);
  if (found.every((el) => el.hidden)) throw new ToolError("Todo eso está oculto.");
  return found.filter((el) => !el.hidden);
}

function cellsOf(drawing: Drawing, args: Record<string, unknown>) {
  const region = readRect(args, "region");
  if (!region) throw new ToolError("En Pixel Art hace falta «region».");
  const { id } = needsLayer(drawing, args.layer);
  const { grid, origin } = drawing.layers.contents().find((l) => l.id === id)!.content as {
    grid: { width: number; pixels: (string | null)[] }; origin: { x: number; y: number };
  };
  const cells = grid.pixels.flatMap((color, i) => {
    const x = (i % grid.width) + origin.x, y = Math.floor(i / grid.width) + origin.y;
    const inside = x >= region.x && y >= region.y && x < region.x + region.width && y < region.y + region.height;
    return color && inside ? [{ x, y, color }] : [];
  });
  if (cells.length === 0) throw new ToolError("En esa zona de la capa no hay nada pintado.");
  return cells;
}
