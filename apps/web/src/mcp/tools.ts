// Las herramientas que ve la IA. Trabajan sobre el dibujo abierto, igual que la
// persona: se ve en el momento y se puede deshacer con Ctrl+Z.
// A propósito no hay ninguna que borre dibujos.
import {
  cellsContent, elementBounds, newLayer, paintCells, paintPixels, translate,
  type PixelContent, type SceneElement,
} from "@dottosora/tools";
import { allowedColor } from "@/drawing/allowed-color";
import { allowedScale, exportImage } from "@/project/export-image";
import { defaultFrame, frameArea, loadProjectImages } from "@/project/paint-project";
import { createProject, sizeLabel } from "@/project/presets";
import { sheetSize } from "@/project/sheet";
import type { Mode, Project } from "@/project/types";
import { listProjects, saveProject } from "@/storage/projects-db";
import { getApp, getDrawing, settled, show, ToolError } from "./app";
import { ELEMENT_TYPES, STROKE_TOOLS, toElements } from "./to-element";
import {
  color, list, num, object, oneOf, optionalNum, text, type Args,
} from "./values";

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; openWorldHint: false };
  run: (args: Args) => Promise<string | Content[]>;
};

const MODES: Mode[] = ["canvas", "vectorial", "pixel-art"];
/** Lado de la imagen que se le enseña a la IA */
const VIEW_SIDE = 1024;
const MAX_LISTED = 300;

const LOOK = { readOnlyHint: true, openWorldHint: false } as const;
const ADD = { destructiveHint: false, openWorldHint: false } as const;
const CHANGE = { destructiveHint: true, openWorldHint: false } as const;

const schema = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object", properties, required, additionalProperties: false,
});
const number = (description?: string) => ({ type: "number", ...(description && { description }) });
const hex = (description: string) => ({ type: "string", description: `${description}. Formato #RRGGBB` });
const LAYER = {
  type: "string",
  description: "Nombre de la capa. Si no existe, se crea encima de todas. Sin valor: la capa activa",
};
const IDS = { type: "array", items: { type: "string" }, description: "Los que da draw o list_elements" };

const round = (n: number) => Math.round(n * 10) / 10;
const json = (value: unknown) => JSON.stringify(value);

type Drawing = Awaited<ReturnType<typeof getDrawing>>;

/** La capa pedida; null = hay que crearla */
function findLayer({ layers }: Drawing, name: unknown) {
  const { layers: all, activeId } = layers.state();
  if (name == null) return all.find((l) => l.id === activeId)!;
  return all.find((l) => l.name === name || l.id === name) ?? null;
}

function editable<L extends { name: string; locked: boolean }>(layer: L): L {
  if (layer.locked) throw new ToolError(`La capa «${layer.name}» está bloqueada: la bloqueó la persona.`);
  return layer;
}

function needsLayer(drawing: Drawing, name: unknown) {
  const layer = findLayer(drawing, name);
  if (!layer) throw new ToolError(`No hay ninguna capa «${String(name)}».`);
  return layer;
}

async function sceneDrawing() {
  const drawing = await getDrawing();
  if (drawing.project.mode === "pixel-art") {
    throw new ToolError("Este dibujo es de Pixel Art: usa draw_pixels.");
  }
  return drawing;
}

const elementsOf = ({ layers }: Drawing) =>
  layers.contents() as { id: string; name: string; locked: boolean; content: SceneElement[] }[];

/** Cambia los elementos con esos ids, estén en la capa que estén */
function changeElements(drawing: Drawing, args: Args, change: (el: SceneElement) => SceneElement | null) {
  const ids = new Set(list(args, "ids", 2000));
  const touched = elementsOf(drawing).filter((l) => l.content.some((el) => ids.has(el.id)));
  const found = touched.flatMap((l) => editable(l).content.filter((el) => ids.has(el.id)));
  const locked = found.find((el) => el.locked);
  if (locked) throw new ToolError(`El elemento ${locked.id} está bloqueado: lo bloqueó la persona.`);
  if (found.length < ids.size) {
    const known = new Set(found.map((el) => el.id));
    throw new ToolError(`No existen estos ids: ${[...ids].filter((id) => !known.has(id as string)).join(", ")}. Mira list_elements.`);
  }
  // Antes de tocar nada: si uno falla, no se queda a medias
  const next = new Map(found.map((el) => [el.id, change(el)]));
  for (const layer of touched) {
    drawing.layers.edit(layer.id, (content) =>
      (content as SceneElement[]).flatMap((el) => {
        const changed = next.get(el.id);
        return changed === undefined ? [el] : changed ? [changed] : [];
      }),
    );
  }
  return found.length;
}

function describe({ project, layers, editor }: Drawing) {
  const sheet = sheetSize(project);
  const { layers: all, activeId, background } = layers.state();
  const seen = editor.visible();
  return {
    id: project.id,
    name: project.name,
    mode: project.mode,
    unsaved: getApp().unsaved,
    // Las medidas del dibujo van en px; en Pixel Art, en celdas
    sheet: sheet
      ? { x: 0, y: 0, width: round(sheet.width), height: round(sheet.height) }
      : "infinita, sin bordes",
    visibleArea: {
      x: round(seen.x), y: round(seen.y), width: round(seen.width), height: round(seen.height),
    },
    background,
    layersFromBottomToTop: all.map(({ name, visible, locked, opacity, id }) => ({
      name, visible, locked, opacity, active: id === activeId,
    })),
  };
}

const toBase64 = async (blob: Blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 32_768));
  }
  return btoa(binary);
};

/** Celdas de draw_pixels; color null = borrar */
function readCells(args: Args, project: Project) {
  const cells: { x: number; y: number; color: string | null }[] = [];
  const paint = (value: unknown, name: string) => value === null ? null : allowedColor(project, color(value, name));
  const whole = (a: Args, name: string, min = -512, max = 1024) => Math.round(num(a, name, min, max));

  for (const value of args.rects == null ? [] : list(args, "rects", 2000)) {
    const r = object(value, "rects");
    const x = whole(r, "x"), y = whole(r, "y");
    const width = whole(r, "width", 1), height = whole(r, "height", 1);
    const c = paint(r.color, "color");
    for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) cells.push({ x: x + dx, y: y + dy, color: c });
    if (cells.length > 2_000_000) throw new ToolError("Demasiadas celdas en una llamada.");
  }
  if (args.rows != null) {
    const palette = object(args.palette, "palette");
    const colors = new Map(Object.entries(palette).map(([key, c]) => [key, paint(c, `palette.${key}`)]));
    const x = args.x == null ? 0 : whole(args, "x"), y = args.y == null ? 0 : whole(args, "y");
    list(args, "rows", 1024).forEach((row, dy) => {
      if (typeof row !== "string") throw new ToolError("«rows» es una lista de textos.");
      [...row].forEach((key, dx) => {
        if (key === "." || key === " ") return;
        const c = colors.get(key);
        if (c === undefined) throw new ToolError(`«${key}» no está en «palette».`);
        cells.push({ x: x + dx, y: y + dy, color: c });
      });
    });
  }
  for (const value of args.cells == null ? [] : list(args, "cells", 20_000)) {
    if (!Array.isArray(value)) throw new ToolError("Cada una de «cells» es [x, y, color].");
    const c = { x: value[0], y: value[1] };
    cells.push({ x: whole(c, "x"), y: whole(c, "y"), color: paint(value[2], "color") });
  }
  if (cells.length === 0) throw new ToolError("Falta qué pintar: «rows», «rects» o «cells».");
  return cells;
}

const TOOLS: Tool[] = [
  {
    name: "get_status",
    title: "Ver qué hay abierto",
    description: "El dibujo abierto: modo, tamaño, zona que ve la persona, fondo y capas. Empieza por aquí.",
    inputSchema: schema({}),
    annotations: LOOK,
    run: async () =>
      getApp().project
        ? json(describe(await getDrawing()))
        : "No hay ningún dibujo abierto. Usa create_drawing, o list_drawings y open_drawing.",
  },
  {
    name: "view_drawing",
    title: "Mirar el dibujo",
    description:
      "Imagen de cómo está el dibujo abierto ahora. Úsala después de dibujar para comprobar el resultado y corregirlo.",
    inputSchema: schema({}),
    annotations: LOOK,
    run: async () => {
      const { project } = await getDrawing();
      const frame = defaultFrame(project);
      await loadProjectImages(project); // un texto o una foto cuentan para la zona
      const { area } = frameArea(project, frame);
      const fit = VIEW_SIDE / Math.max(area.width, area.height);
      // Pixel Art, a escala entera: cada celda se ve nítida
      const wanted = project.mode === "pixel-art" ? Math.max(1, Math.floor(fit)) : Math.min(2, fit);
      const scale = allowedScale(wanted, area);
      const image = await exportImage(project, { format: "png", scale, transparent: false, frame, quality: 1 });
      return [
        { type: "image", data: await toBase64(image), mimeType: "image/png" },
        {
          type: "text",
          text: `La imagen empieza en x=${round(area.x)}, y=${round(area.y)} del dibujo y abarca ${round(area.width)} × ${round(area.height)}. Escala: ${scale.toFixed(3)} px de imagen por unidad.`,
        },
      ];
    },
  },
  {
    name: "list_drawings",
    title: "Ver los dibujos guardados",
    description: "Los dibujos de la galería, del más reciente al más antiguo (hasta 100).",
    inputSchema: schema({ mode: { type: "string", enum: MODES } }),
    annotations: LOOK,
    run: async (args) => {
      const mode = args.mode == null ? undefined : oneOf(args, "mode", MODES);
      const found = await listProjects({ mode });
      return json(found.slice(0, 100).map((p) => ({
        id: p.id, name: p.name, mode: p.mode, size: sizeLabel(p), updated: new Date(p.updatedAt).toISOString(),
      })));
    },
  },
  {
    name: "open_drawing",
    title: "Abrir un dibujo",
    description: "Abre en la app un dibujo de la galería. Falla si el que está abierto tiene cambios sin guardar.",
    inputSchema: schema({ id: { type: "string", description: "El que da list_drawings" } }, ["id"]),
    annotations: ADD,
    run: async (args) => {
      const id = text(args, "id");
      const found = (await listProjects()).find((p) => p.id === id);
      if (!found) throw new ToolError("No hay ningún dibujo con ese id. Mira list_drawings.");
      await show(found);
      return json(describe(await getDrawing()));
    },
  },
  {
    name: "create_drawing",
    title: "Crear un dibujo",
    description:
      "Crea un dibujo, lo guarda en la galería y lo abre. canvas = a mano alzada, vectorial = formas editables que se exportan a SVG, pixel-art = celdas. Falla si el abierto tiene cambios sin guardar.",
    inputSchema: schema(
      {
        name: { type: "string" },
        mode: { type: "string", enum: MODES },
        width: number("Ancho de la hoja en px (celdas en pixel-art). Sin ancho ni alto: 1920×1080, o 32×32"),
        height: number("Alto de la hoja"),
        background: hex("Color de la hoja"),
      },
      ["name", "mode"],
    ),
    annotations: ADD,
    run: async (args) => {
      const mode = oneOf(args, "mode", MODES);
      const max = mode === "pixel-art" ? 1024 : 10_000;
      const created = createProject(mode);
      const old = created.mode === "pixel-art" ? created : created.size;
      const width = Math.round(optionalNum(args, "width", 1, max) ?? old.width);
      const height = Math.round(optionalNum(args, "height", 1, max) ?? old.height);
      const common = {
        name: text(args, "name"),
        sheet: {
          ...created.sheet,
          kind: "normal" as const,
          ...(args.background != null && { color: color(args.background, "background") }),
        },
      };
      const project: Project = created.mode === "pixel-art"
        ? { ...created, ...common, width, height }
        : { ...created, ...common, size: { ...created.size, width, height } };
      if (getApp().unsaved) await show(project); // falla y explica por qué, sin crear nada
      await saveProject(project);
      await show(project);
      return json(describe(await getDrawing()));
    },
  },
  {
    name: "draw",
    title: "Dibujar",
    description: [
      "Añade elementos al dibujo abierto (Canvas y Vectorial). El primero queda debajo de los siguientes.",
      "x crece hacia la derecha e y hacia abajo; con hoja, (0,0) es su esquina de arriba a la izquierda.",
      "Tipos y lo que lleva cada uno:",
      "stroke = trazo a mano: points [[x,y],...] o [[x,y,presión 0-1],...], color, size, tool.",
      "line: x1, y1, x2, y2, stroke, strokeWidth, arrow.",
      "rect: x, y, width, height, radius. ellipse: cx, cy, rx, ry.",
      "path: d, un path SVG con M L H V C S Q T Z (sin arcos A). Cada M es una forma aparte: no hace huecos.",
      "text: x, y (esquina de arriba a la izquierda), text, color, size, bold, italic.",
      "rect, ellipse y path llevan fill y/o stroke. Devuelve los ids.",
    ].join("\n"),
    inputSchema: schema(
      {
        layer: LAYER,
        elements: {
          type: "array",
          maxItems: 1000,
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: ELEMENT_TYPES },
              points: { type: "array", items: { type: "array", items: { type: "number" } } },
              tool: { type: "string", enum: STROKE_TOOLS, description: "Solo stroke. Por defecto pen (línea limpia)" },
              color: hex("Color de stroke y text"),
              size: number("Grosor del trazo, o tamaño de letra"),
              x: number(), y: number(), width: number(), height: number(),
              radius: number("Esquinas redondeadas"),
              cx: number(), cy: number(), rx: number(), ry: number(),
              x1: number(), y1: number(), x2: number(), y2: number(),
              arrow: { type: "string", enum: ["end", "both"] },
              d: { type: "string" },
              text: { type: "string" },
              bold: { type: "boolean" },
              italic: { type: "boolean" },
              fill: hex("Relleno"),
              stroke: hex("Borde"),
              strokeWidth: number("Por defecto 3"),
              dash: { type: "string", enum: ["dashed", "dotted"] },
              round: { type: "boolean", description: "Puntas y uniones redondeadas" },
              gradient: {
                type: "object",
                description: "De fill a este color. angle: 0 = a la derecha, 90 = hacia abajo",
                properties: { type: { type: "string", enum: ["linear", "radial"] }, color: hex("Color final"), angle: number() },
                required: ["color"],
              },
              opacity: number("0-1"),
              rotation: number("Grados, alrededor de su centro. Solo rect, ellipse y text"),
            },
            required: ["type"],
          },
        },
      },
      ["elements"],
    ),
    annotations: ADD,
    run: async (args) => {
      const drawing = await sceneDrawing();
      const items = list(args, "elements", 1000);
      const elements = items.flatMap((item, i) => {
        try {
          return toElements(item, drawing.project.mode);
        } catch (error) {
          throw error instanceof ToolError ? new ToolError(`Elemento ${i + 1}: ${error.message} No se ha dibujado nada.`) : error;
        }
      });
      const layer = findLayer(drawing, args.layer);
      if (layer) {
        drawing.layers.edit(editable(layer).id, (content) => [...(content as SceneElement[]), ...elements]);
        return json({ layer: layer.name, ids: elements.map((el) => el.id) });
      }
      const name = text(args, "layer");
      drawing.layers.addFrom([newLayer(name, elements)]);
      // Al entrar en el dibujo cambian de id
      const added = elementsOf(drawing).at(-1)!;
      return json({ layer: name, ids: added.content.map((el) => el.id) });
    },
  },
  {
    name: "draw_pixels",
    title: "Pintar píxeles",
    description: [
      "Pinta celdas en el dibujo abierto de Pixel Art. (0,0) es la celda de arriba a la izquierda.",
      "rows + palette es lo mejor para un sprite: cada texto es una fila y cada letra un color de palette;",
      '"." o espacio no tocan la celda. Ejemplo: rows [".##.","#oo#"], palette {"#":"#1B3A6B","o":"#5FE6F0"}.',
      "Se pintan en este orden: rects, rows, cells. Un color null borra.",
    ].join("\n"),
    inputSchema: schema({
      layer: LAYER,
      rows: { type: "array", items: { type: "string" } },
      palette: { type: "object", additionalProperties: { type: ["string", "null"] } },
      x: number("Dónde empieza rows. Por defecto 0"),
      y: number("Dónde empieza rows. Por defecto 0"),
      rects: {
        type: "array",
        items: {
          type: "object",
          properties: { x: number(), y: number(), width: number(), height: number(), color: { type: ["string", "null"] } },
          required: ["x", "y", "width", "height", "color"],
        },
      },
      cells: { type: "array", description: "[[x, y, color], ...]", items: { type: "array" } },
    }),
    annotations: CHANGE,
    run: async (args) => {
      const drawing = await getDrawing();
      const { project, layers } = drawing;
      if (project.mode !== "pixel-art") throw new ToolError("Este dibujo no es de Pixel Art: usa draw.");
      // Una celda pintada dos veces: vale la última
      const last = new Map(readCells(args, project).map((c) => [`${c.x},${c.y}`, c]));
      const cells = [...last.values()];
      const painted = cells.flatMap((c) => (c.color === null ? [] : [{ ...c, color: c.color }]));
      const erased = cells.filter((c) => c.color === null);
      const infinite = project.sheet.kind === "infinite";

      const layer = findLayer(drawing, args.layer);
      if (layer) {
        layers.edit(editable(layer).id, (content) => {
          const doc = { ...(content as PixelContent), infinite, background: "" };
          const { grid, origin } = paintPixels(paintCells(doc, erased, null), painted);
          return { grid, origin };
        });
      } else layers.addFrom([newLayer(text(args, "layer"), cellsContent(painted))]);

      const outside = infinite ? 0 : cells.filter((c) => c.x < 0 || c.y < 0 || c.x >= project.width || c.y >= project.height).length;
      return `Pintadas ${painted.length} celdas y borradas ${erased.length}.${outside ? ` ${outside} caían fuera de la hoja y no se ven.` : ""}`;
    },
  },
  {
    name: "list_elements",
    title: "Ver los elementos",
    description: "Lo que hay dibujado en Canvas o Vectorial, de abajo arriba: id, tipo, zona que ocupa y colores.",
    inputSchema: schema({ layer: { type: "string", description: "Solo los de esta capa" } }),
    annotations: LOOK,
    run: async (args) => {
      const drawing = await sceneDrawing();
      const only = args.layer == null ? null : needsLayer(drawing, args.layer).id;
      const all = elementsOf(drawing).filter((l) => !only || l.id === only).flatMap((l) =>
        l.content.map((el) => {
          const b = elementBounds(el);
          return {
            id: el.id,
            layer: l.name,
            type: el.type === "bezier" ? "path" : el.type,
            box: [b.x, b.y, b.width, b.height].map(round),
            ...("color" in el && { color: el.color }),
            ...("fill" in el && { fill: el.fill, stroke: el.stroke }),
            ...(el.type === "text" && { text: el.text }),
            ...(el.type === "stroke" && el.erase && { eraser: true }),
            ...(el.locked && { locked: true }),
          };
        }),
      );
      return json({ total: all.length, box: "[x, y, ancho, alto]", elements: all.slice(0, MAX_LISTED) });
    },
  },
  {
    name: "edit_elements",
    title: "Cambiar elementos",
    description: "Mueve o cambia el aspecto de elementos ya dibujados (Canvas y Vectorial).",
    inputSchema: schema(
      {
        ids: IDS,
        dx: number("Cuánto se mueve a la derecha"),
        dy: number("Cuánto se mueve hacia abajo"),
        color: hex("Color de los trazos, textos y zonas pintadas"),
        fill: { ...hex("Relleno de las formas; null = sin relleno"), type: ["string", "null"] },
        stroke: { ...hex("Borde de las formas; null = sin borde"), type: ["string", "null"] },
        strokeWidth: number(),
        opacity: number("0-1"),
        text: { type: "string", description: "Texto nuevo, para los de tipo text" },
      },
      ["ids"],
    ),
    annotations: CHANGE,
    run: async (args) => {
      const drawing = await sceneDrawing();
      const dx = optionalNum(args, "dx") ?? 0, dy = optionalNum(args, "dy") ?? 0;
      const opacity = optionalNum(args, "opacity", 0, 1);
      const strokeWidth = optionalNum(args, "strokeWidth", 0, 1000);
      const solid = args.color == null ? null : color(args.color, "color");
      const words = args.text == null ? null : text(args, "text");
      const paint = (name: "fill" | "stroke") => args[name] === null ? null : color(args[name], name);
      const shape = {
        ...(args.fill !== undefined && { fill: paint("fill"), gradient: undefined }),
        ...(args.stroke !== undefined && { stroke: paint("stroke") }),
        ...(strokeWidth !== undefined && { strokeWidth }),
      };
      const count = changeElements(drawing, args, (old) => {
        const el = { ...(dx || dy ? translate(old, dx, dy) : old), ...(opacity !== undefined && { opacity }) } as SceneElement;
        if (el.type === "image") return el;
        if (el.type === "text") return { ...el, ...(solid && { color: solid }), ...(words && { text: words }) };
        if (el.type === "stroke" || el.type === "area") return { ...el, ...(solid && { color: solid }) };
        return { ...el, ...shape };
      });
      return `Cambiados ${count} elementos.`;
    },
  },
  {
    name: "delete_elements",
    title: "Quitar elementos",
    description: "Quita elementos del dibujo abierto (Canvas y Vectorial). Se puede deshacer con undo.",
    inputSchema: schema({ ids: IDS }, ["ids"]),
    annotations: CHANGE,
    run: async (args) => `Quitados ${changeElements(await sceneDrawing(), args, () => null)} elementos.`,
  },
  {
    name: "edit_layer",
    title: "Cambiar una capa",
    description: "Cambia el nombre, la opacidad o si se ve una capa. Para crear una, dibuja en ella con draw o draw_pixels.",
    inputSchema: schema(
      {
        layer: { type: "string", description: "Su nombre" },
        name: { type: "string", description: "Nombre nuevo" },
        opacity: number("0-1"),
        visible: { type: "boolean" },
      },
      ["layer"],
    ),
    annotations: CHANGE,
    run: async (args) => {
      const drawing = await getDrawing();
      const layer = editable(needsLayer(drawing, args.layer));
      const opacity = optionalNum(args, "opacity", 0, 1);
      drawing.layers.change(layer.id, {
        ...(args.name != null && { name: text(args, "name") }),
        ...(opacity !== undefined && { opacity }),
        ...(typeof args.visible === "boolean" && { visible: args.visible }),
      });
      return "Hecho.";
    },
  },
  {
    name: "set_background",
    title: "Cambiar el fondo",
    description: "Cambia el color de la hoja del dibujo abierto.",
    inputSchema: schema({ color: hex("Color del fondo") }, ["color"]),
    annotations: CHANGE,
    run: async (args) => {
      const { layers, project } = await getDrawing();
      layers.setBackground(allowedColor(project, color(args.color, "color")));
      return "Hecho.";
    },
  },
  {
    name: "undo",
    title: "Deshacer",
    description: "Deshace el último cambio del dibujo abierto, sea de la IA o de la persona. Es lo mismo que Ctrl+Z.",
    inputSchema: schema({}),
    annotations: CHANGE,
    run: async () => {
      const { editor, layers } = await getDrawing();
      const before = layers.contents();
      editor.undo();
      return layers.contents() === before ? "No había nada que deshacer." : "Deshecho.";
    },
  },
  {
    name: "save_drawing",
    title: "Guardar",
    description: "Guarda en la galería el dibujo abierto, con todos los cambios que tenga. Es lo mismo que Ctrl+S.",
    inputSchema: schema({}),
    annotations: CHANGE,
    run: async () => {
      if (!getApp().project) throw new ToolError("No hay ningún dibujo abierto.");
      await settled();
      await getApp().save();
      return "Guardado.";
    },
  },
];

export const TOOL_LIST = TOOLS.map(({ run: _, ...tool }) => tool);

/** null = no existe esa herramienta */
export async function callTool(name: unknown, args: Args) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return null;
  try {
    const result = await tool.run(args);
    if (!tool.annotations.readOnlyHint) await settled();
    return { content: typeof result === "string" ? [{ type: "text", text: result }] : result };
  } catch (error) {
    if (!(error instanceof ToolError)) console.error(error);
    const message = error instanceof ToolError ? error.message : "Algo falló dentro de DottoSora.";
    return { content: [{ type: "text", text: message }], isError: true };
  }
}
