// Las herramientas que ve la IA. Trabajan sobre el dibujo abierto, igual que la
// persona: se ve en el momento y se puede deshacer con Ctrl+Z.
// A propósito no hay ninguna que borre dibujos.
import type { Rect } from "@dottosora/core";
import {
  cellsContent, formulaError, newLayer, paintCells, paintPixels, reorder, TEXT_FONTS,
  type Order, type PixelContent, type SceneElement,
} from "@dottosora/tools";
import { allowedColor } from "@/drawing/allowed-color";
import { cropBlob, imageToCells, readImage } from "@/drawing/external-content";
import { ownFonts } from "@/materials/library";
import { allowedScale, exportImage } from "@/project/export-image";
import { defaultFrame, frameArea, loadProjectImages, loadTextFonts } from "@/project/paint-project";
import { sheetSize } from "@/project/sheet";
import type { Mode, Project } from "@/project/types";
import { captureScreen } from "@utils/capture-screen";
import { getApp, getDrawing, openProject, settled, ToolError } from "./app";
import { DRAW_TYPES, toDrawn } from "./composite";
import { describe, type Drawing } from "./describe";
import {
  boxes, boxOf, editable, elementsOf, findLayer, needsLayer, readRect, sceneDrawing, wanted,
} from "./drawing-parts";
import { EDITABLE, readEdit, typeName } from "./edit-element";
import { imageFromBase64, readImageFile } from "./files";
import { LIBRARY_TOOLS } from "./library-tools";
import { findPiece, PIECE_TOOLS } from "./pieces";
import { readEffect, STROKE_TOOLS } from "./to-element";
import {
  ADD, CHANGE, DRAWING, hex, json, LOOK, number, orNull, round, schema, string, type Tool,
} from "./tool";
import {
  color, list, num, object, oneOf, optionalNum, text, type Args,
} from "./values";

/** Lado de la imagen que se le enseña a la IA */
const VIEW_SIDE = 1024;
/** Lo más que puede pedir */
const MAX_VIEW_SIDE = 2048;
const MAX_LISTED = 300;
/** Lo que da list_elements si no se dice cuántos */
const USUAL_LISTED = 50;
/** Como los llama la IA */
const LISTED_TYPES = ["stroke", "line", "rect", "ellipse", "path", "text", "image", "area"] as const;

const LAYER = {
  type: "string",
  description: "Nombre de la capa. Si no existe, se crea encima de todas. Sin valor: la capa activa",
};
const ORDERS = ["front", "forward", "backward", "back"] as const satisfies readonly Order[];
const effect = (what: string) => ({
  type: "object",
  description: `${what} Medidas en px del dibujo`,
  properties: { color: hex("Color"), blur: number("Difuminado"), dx: number("A la derecha"), dy: number("Hacia abajo") },
  required: ["color"],
});
/** Lo mismo al dibujar y al cambiar */
const LOOKS = {
  font: string("Letra: una de list_fonts"),
  align: { type: "string", enum: ["left", "center", "right"], description: "Por defecto left" },
  maxWidth: number("Solo text: al llegar a este ancho salta de línea solo"),
  lineHeight: number("Solo text: alto de cada línea, en tamaños de letra. Por defecto 1.2"),
  spans: {
    type: "array",
    description: "Solo text: en vez de text, el texto en trozos seguidos con su propio aspecto. Lo que no diga uno es como el resto",
    items: {
      type: "object",
      properties: { text: { type: "string" }, color: hex("Color"), bold: { type: "boolean" }, size: number() },
      required: ["text"],
    },
  },
  gradient: {
    type: "object",
    description: "De fill a este color. angle: 0 = a la derecha, 90 = hacia abajo",
    properties: { type: { type: "string", enum: ["linear", "radial"] }, color: hex("Color final"), angle: number() },
    required: ["color"],
  },
  shadow: effect("Sombra de una forma, texto o imagen. Por defecto blur 12, dx 6, dy 6."),
  glow: effect("Brillo de neón alrededor de una forma, texto o imagen. Por defecto blur 24."),
  opacity: number("0-1"),
};
const IDS = { type: "array", items: { type: "string" }, description: "Los que dan list_elements, o draw con verbose. El id de un grupo vale por todo lo suyo" };

/** null = la activa */
const layerName = (args: Args) => (args.layer == null ? null : text(args, "layer"));

/** Cambia esos elementos, estén en la capa que estén. null = quitarlo */
function changeElements(
  drawing: Drawing,
  found: SceneElement[],
  change: (el: SceneElement) => SceneElement | null,
  order?: Order,
) {
  // Antes de tocar nada: si uno falla, no se queda a medias
  const next = new Map(found.map((el) => [el.id, change(el)]));
  drawing.layers.editAll((content) => {
    const elements = content as SceneElement[];
    if (!elements.some((el) => next.has(el.id))) return content;
    const changed = elements.flatMap((el) => {
      const other = next.get(el.id);
      return other === undefined ? [el] : other ? [other] : [];
    });
    return order ? reorder({ elements: changed, background: "" }, new Set(next.keys()), order).elements : changed;
  });
}

const toBase64 = async (blob: Blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 32_768));
  }
  return btoa(binary);
};

/** Encima de lo que hay en la capa pedida, o en una nueva */
function addElements(drawing: Drawing, name: unknown, elements: SceneElement[]) {
  const layer = findLayer(drawing, name);
  if (layer) {
    drawing.layers.edit(editable(layer).id, (content) => [...(content as SceneElement[]), ...elements]);
    return { layer: layer.name, elements };
  }
  drawing.layers.addFrom([newLayer(String(name), elements)]);
  // Al entrar en el dibujo cambian de id
  const added = elementsOf(drawing).at(-1)!;
  return { layer: added.name, elements: added.content };
}

type Cell = { x: number; y: number; color: string | null };

/** color null = borrar */
function addCells({ project, ...drawing }: Drawing, name: unknown, cells: Cell[]) {
  if (project.mode !== "pixel-art") throw new ToolError("Este dibujo no es de Pixel Art: usa draw.");
  const painted = cells.flatMap((c) => (c.color === null ? [] : [{ ...c, color: c.color }]));
  const erased = cells.filter((c) => c.color === null);
  const infinite = project.sheet.kind === "infinite";
  const layer = findLayer({ project, ...drawing }, name);
  if (layer) {
    drawing.layers.edit(editable(layer).id, (content) => {
      const doc = { ...(content as PixelContent), infinite, background: "" };
      const { grid, origin } = paintPixels(paintCells(doc, erased, null), painted);
      return { grid, origin };
    });
  } else drawing.layers.addFrom([newLayer(String(name), cellsContent(painted))]);

  const outside = infinite ? 0 : cells.filter((c) => c.x < 0 || c.y < 0 || c.x >= project.width || c.y >= project.height).length;
  return `Pintadas ${painted.length} celdas y borradas ${erased.length}.${outside ? ` ${outside} caían fuera de la hoja y no se ven.` : ""}`;
}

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
  for (const value of args.pieces == null ? [] : list(args, "pieces", 500)) {
    const p = object(value, "pieces");
    const { clip, name } = findPiece(text(p, "name"), project.mode);
    if (clip.kind !== "pixels") throw new ToolError(`«${name}» no es de Pixel Art.`);
    const left = clip.cells.reduce((min, c) => Math.min(min, c.x), Infinity);
    const top = clip.cells.reduce((min, c) => Math.min(min, c.y), Infinity);
    const x = whole(p, "x"), y = whole(p, "y");
    for (const c of clip.cells) cells.push({ x: c.x - left + x, y: c.y - top + y, color: allowedColor(project, c.color) });
  }
  if (cells.length === 0) throw new ToolError("Falta qué pintar: «rows», «rects», «cells» o «pieces».");
  return cells;
}

/** Mal escrita se vería el código en el dibujo: mejor que la IA la corrija */
async function checkFormulas(elements: SceneElement[]) {
  for (const el of elements) {
    if (el.type !== "text" || !el.latex) continue;
    const error = await formulaError(el.text);
    if (error) throw new ToolError(`La fórmula «${el.text}» tiene un error: ${error}. No se ha cambiado nada.`);
  }
}

const isWhole = ({ width, height }: Rect) => width === 1 && height === 1;

/** Qué parte de la imagen se usa, de 0 a 1. Con ancho y alto, la que tiene esa forma */
function fitCrop(
  image: { width: number; height: number },
  asked: Rect | null,
  { width, height }: { width?: number; height?: number },
): Rect {
  let { x, y, width: w, height: h } = asked ?? { x: 0, y: 0, ...image };
  if (x < 0 || y < 0 || x + w > image.width + 0.5 || y + h > image.height + 0.5) {
    throw new ToolError(`«crop» se sale de la imagen, que mide ${image.width} × ${image.height}.`);
  }
  if (width && height) {
    const wide = Math.min(w, h * (width / height)), high = Math.min(h, w * (height / width));
    x += (w - wide) / 2;
    y += (h - high) / 2;
    w = wide;
    h = high;
  }
  return {
    x: x / image.width, y: y / image.height,
    width: Math.min(1, w / image.width), height: Math.min(1, h / image.height),
  };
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
      "Imagen de cómo está el dibujo abierto ahora. Úsala después de dibujar para comprobar el resultado y corregirlo. Con region se ve de cerca una parte: así se leen los textos pequeños.",
    inputSchema: schema({
      ...DRAWING,
      region: { type: "array", items: { type: "number" }, description: "[x, y, ancho, alto] del dibujo. Sin valor: entero" },
      scale: number("Px de imagen por unidad del dibujo. Sin valor: la que quepa"),
    }),
    annotations: LOOK,
    run: async (args) => {
      const region = readRect(args, "region");
      const asked = optionalNum(args, "scale", 0.01, 64);
      const { project } = await getDrawing(args.drawingId);
      const frame = region ? { what: region, margin: 0 } : defaultFrame(project);
      await loadProjectImages(project); // un texto o una foto cuentan para la zona
      const { area } = frameArea(project, frame);
      const side = Math.max(area.width, area.height);
      const fit = VIEW_SIDE / side;
      // Pixel Art, a escala entera: cada celda se ve nítida
      const usual = project.mode === "pixel-art" ? Math.max(1, Math.floor(fit)) : Math.min(region ? 8 : 2, fit);
      const scale = allowedScale(Math.min(asked ?? usual, Math.max(usual, MAX_VIEW_SIDE / side)), area);
      const image = await exportImage(project, { format: "png", scale, transparent: false, frame, quality: 1 });
      return [
        { type: "image", data: await toBase64(image), mimeType: "image/png" },
        {
          type: "text",
          text: `La imagen empieza en x=${round(area.x)}, y=${round(area.y)} del dibujo y abarca ${round(area.width)} × ${round(area.height)}. Escala: ${scale.toFixed(3)} px de imagen por unidad.${asked && scale < asked ? " Es la mayor posible: pide una region más pequeña." : ""}`,
        },
      ];
    },
  },
  {
    name: "capture_screen",
    title: "Capturar la ventana",
    description:
      "Captura de la ventana de DottoSora tal como la ve la persona, con sus menús y su zoom. Para ver el dibujo entero y limpio, usa view_drawing.",
    inputSchema: schema({}),
    annotations: LOOK,
    run: async () => {
      const image = await captureScreen().catch(() => {
        throw new ToolError("No se pudo hacer la captura. Puede que la ventana esté minimizada.");
      });
      return [{ type: "image", data: await toBase64(image), mimeType: "image/png" }];
    },
  },
  {
    name: "draw",
    title: "Dibujar",
    description: [
      "Añade elementos al dibujo abierto (Canvas y Vectorial). El primero queda debajo de los siguientes.",
      "x crece hacia la derecha e y hacia abajo; con hoja, (0,0) es su esquina de arriba a la izquierda.",
      "Lo que se repita en casi todos (color, font, bold...) ponlo una vez en defaults: vale para cada elemento, salvo lo que diga él mismo.",
      "Tipos y lo que lleva cada uno:",
      "stroke = trazo a mano: points [[x,y],...] o [[x,y,presión 0-1],...], color, size, tool.",
      "line: x1, y1, x2, y2, stroke, strokeWidth, arrow.",
      "rect: x, y, width, height, radius. ellipse: cx, cy, rx, ry.",
      "path: d, un path SVG con M L H V C S Q T Z (sin arcos A). Cada M es una forma aparte: no hace huecos.",
      "text: x, y (esquina de arriba a la izquierda), text, color, size, font, bold, italic, latex, maxWidth, align, lineHeight, spans.",
      "Estos dibujan varias cosas de una vez, y quedan agrupadas. Úsalos en vez de hacerlo a mano:",
      "plot = ejes con números y la curva de una función: x, y, width, height (su caja), fn (\"1/x\", \"2x^2 - 3\", \"sin(pi x)\"), color, xRange [-10, 10], yRange (sin él, el que encaje), stroke (color de la curva), strokeWidth, size (de los números, 18), grid, ticks, points (en unidades de los ejes). Otra curva encima: otro plot con la misma caja, los mismos rangos y axes: false. Los números pueden asomar por fuera de la caja.",
      "points = muchos puntos en un solo elemento: points [[x,y],...], color, radius (5).",
      "heading = título con un círculo y una flecha delante: x, y, text, color, size (40), stroke (color del círculo).",
      "card = caja con título y texto o fórmula dentro: x, y, title, text, latex, color, size (32), titleColor, fill, stroke, align (center). Sin width ni height mide lo que lleve.",
      "piece = algo que guardó la persona (list_pieces): name, x, y (su esquina), width o height para cambiarle el tamaño, y texts para cambiar sus textos, en orden (null = dejar ese).",
      "Con maxWidth el texto salta de línea solo y su caja mide ese ancho; align lo coloca dentro de ella.",
      "Para matemáticas o química usa text con latex: true. Sin $, todo text es una fórmula por línea: \"\\frac{a}{b}\". Con texto alrededor, solo lo que va entre $...$: \"El área es $\\pi r^2$\". Admite entornos (aligned, cases, pmatrix...) y \\ce{H2O}.",
      "El tamaño de una fórmula depende de lo que lleve: con verbose sale su box, para colocar lo de al lado.",
      "rect, ellipse y path llevan fill y/o stroke. Todos menos stroke admiten shadow y glow.",
      "Devuelve cuántos ha dibujado y la zona que ocupan. Con verbose: true, también el id y la box [x, y, ancho, alto] de cada uno: pídelo solo si te hacen falta para colocar o cambiar algo.",
    ].join("\n"),
    inputSchema: schema(
      {
        ...DRAWING,
        layer: LAYER,
        verbose: { type: "boolean", description: "Devolver el id y la box de cada elemento. Por defecto false" },
        defaults: {
          type: "object",
          description: "Propiedades para todos los elementos de esta llamada. Ejemplo: {\"font\":\"Ink Free\",\"bold\":true,\"color\":\"#12244A\"}. Ojo: size es también el grosor de stroke",
        },
        elements: {
          type: "array",
          maxItems: 1000,
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: DRAW_TYPES },
              points: { type: "array", items: { type: "array", items: { type: "number" } } },
              tool: { type: "string", enum: STROKE_TOOLS, description: "Solo stroke. Por defecto pen (línea limpia)" },
              color: hex("Color de stroke, text y los que agrupan"),
              size: number("Grosor del trazo, o tamaño de letra"),
              x: number(), y: number(), width: number(), height: number(),
              radius: number("Esquinas redondeadas; en points, el de cada punto"),
              fn: string("Solo plot: función de x. Con + - * / ^, pi, e, sin, cos, tan, ln, log, exp, sqrt, abs..."),
              xRange: { type: "array", items: { type: "number" } },
              yRange: { type: "array", items: { type: "number" } },
              axes: { type: "boolean", description: "Solo plot. Por defecto true" },
              ticks: { type: "boolean", description: "Solo plot: números en los ejes. Por defecto true" },
              grid: { type: "boolean", description: "Solo plot: cuadrícula. Por defecto false" },
              title: string("Solo card"),
              titleColor: hex("Solo card. Por defecto, color"),
              name: string("Solo piece: su nombre o su id"),
              texts: { type: "array", items: { type: ["string", "null"] }, description: "Solo piece" },
              cx: number(), cy: number(), rx: number(), ry: number(),
              x1: number(), y1: number(), x2: number(), y2: number(),
              arrow: { type: "string", enum: ["end", "both"] },
              d: { type: "string" },
              text: { type: "string" },
              bold: { type: "boolean" },
              italic: { type: "boolean" },
              latex: { type: "boolean", description: "Solo text: lleva fórmulas en LaTeX" },
              fill: hex("Relleno"),
              stroke: hex("Borde"),
              strokeWidth: number("Por defecto 3"),
              dash: { type: "string", enum: ["dashed", "dotted"] },
              round: { type: "boolean", description: "Puntas y uniones redondeadas" },
              ...LOOKS,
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
      const drawing = await sceneDrawing(args);
      const items = list(args, "elements", 1000);
      const defaults = args.defaults == null ? {} : object(args.defaults, "defaults");
      const elements: SceneElement[] = [];
      for (const [i, item] of items.entries()) {
        try {
          elements.push(...(await toDrawn(item, defaults, drawing.project.mode)));
        } catch (error) {
          throw error instanceof ToolError ? new ToolError(`Elemento ${i + 1}: ${error.message} No se ha dibujado nada.`) : error;
        }
      }
      await checkFormulas(elements);
      await loadTextFonts(elements); // sin su letra, la box saldría mal
      drawing.check();
      const added = addElements(drawing, layerName(args), elements);
      const box = boxOf(...added.elements);
      if (args.verbose === true) return json({ layer: added.layer, box, elements: boxes(added.elements, () => true) });
      return `${items.length} ${items.length === 1 ? "dibujado" : "dibujados"} en la capa «${added.layer}». Ocupan [${box.join(", ")}].`;
    },
  },
  {
    name: "insert_image",
    title: "Poner una imagen",
    description: [
      "Pone en el dibujo abierto una imagen (PNG, JPG, WebP, GIF, BMP, AVIF o SVG): un archivo del equipo de la persona (path) o su contenido (data). Queda guardada dentro del dibujo.",
      "No se deforma: con solo width o solo height, el otro sale solo; con los dos, llena ese hueco y se recorta lo que sobra, centrada.",
      "En Pixel Art se convierte en celdas; en Canvas y Vectorial queda como imagen, y devuelve su id y la zona que ocupa.",
    ].join("\n"),
    inputSchema: schema(
      {
        ...DRAWING,
        path: string("Ruta completa del archivo, como C:\\Users\\ana\\foto.png"),
        data: string("En vez de path: la imagen en base64, sola o como data:image/png;base64,..."),
        x: number("Dónde va su esquina de arriba a la izquierda"),
        y: number("Dónde va su esquina de arriba a la izquierda"),
        width: number("Ancho en el dibujo (celdas en Pixel Art). Sin ancho ni alto: el suyo; en Pixel Art, lo que quepa en la hoja"),
        height: number("Alto en el dibujo"),
        crop: { type: "array", items: { type: "number" }, description: "[x, y, ancho, alto] de la parte que se usa, en px de la imagen original" },
        radius: number("Esquinas redondeadas. No vale en Pixel Art"),
        opacity: number("0-1. No vale en Pixel Art"),
        shadow: LOOKS.shadow,
        glow: LOOKS.glow,
        layer: LAYER,
      },
      ["x", "y"],
    ),
    annotations: ADD,
    run: async (args) => {
      if ((args.path == null) === (args.data == null)) throw new ToolError("Hace falta «path» o «data», uno de los dos.");
      const drawing = await getDrawing(args.drawingId);
      const { project } = drawing;
      const name = layerName(args);
      const layer = findLayer(drawing, name);
      if (layer) editable(layer); // antes de leer nada
      const x = num(args, "x"), y = num(args, "y");
      const pixelArt = project.mode === "pixel-art";
      const [min, max] = pixelArt ? [1, 1024] : [0.01, undefined];
      const box = { width: optionalNum(args, "width", min, max), height: optionalNum(args, "height", min, max) };
      const asked = readRect(args, "crop");
      const look = {
        radius: optionalNum(args, "radius", 0),
        opacity: optionalNum(args, "opacity", 0, 1),
        ...(args.shadow != null && { shadow: readEffect(args.shadow, "shadow") }),
        ...(args.glow != null && { glow: readEffect(args.glow, "glow") }),
      };
      const extra = Object.entries(look).find(([, value]) => value !== undefined);
      if (pixelArt && extra) throw new ToolError(`«${extra[0]}» no vale en Pixel Art.`);

      const file = args.data == null ? await readImageFile(text(args, "path")) : imageFromBase64(text(args, "data"));
      const image = await readImage(file).catch(() => {
        throw new ToolError("Eso no se puede leer como imagen.");
      });
      const crop = fitCrop(image, asked, box);
      const seen = { width: image.width * crop.width, height: image.height * crop.height };
      if (pixelArt) {
        const wide = box.width ?? (box.height && box.height * (seen.width / seen.height));
        const cells = await imageToCells(
          isWhole(crop) ? file : await cropBlob(file, crop), sheetSize(project), wide && Math.max(1, Math.round(wide)),
        );
        if (cells.length === 0) throw new ToolError("La imagen es toda transparente.");
        drawing.check();
        return addCells(drawing, name, cells.map((c) => ({
          x: c.x + Math.round(x), y: c.y + Math.round(y), color: allowedColor(project, c.color),
        })));
      }
      const scale = box.width ? box.width / seen.width : box.height ? box.height / seen.height : 1;
      drawing.check();
      const added = addElements(drawing, name, [{
        id: crypto.randomUUID(), type: "image", src: image.src, x, y,
        width: seen.width * scale, height: seen.height * scale,
        ...(!isWhole(crop) && { crop }),
        ...look,
      }]);
      const [el] = added.elements;
      return json({ layer: added.layer, id: el.id, box: boxOf(el) });
    },
  },
  {
    name: "draw_pixels",
    title: "Pintar píxeles",
    description: [
      "Pinta celdas en el dibujo abierto de Pixel Art. (0,0) es la celda de arriba a la izquierda.",
      "rows + palette es lo mejor para un sprite: cada texto es una fila y cada letra un color de palette;",
      '"." o espacio no tocan la celda. Ejemplo: rows [".##.","#oo#"], palette {"#":"#1B3A6B","o":"#5FE6F0"}.',
      "pieces pone piezas guardadas (list_pieces); x, y es su esquina de arriba a la izquierda.",
      "Se pintan en este orden: rects, rows, cells, pieces. Un color null borra.",
    ].join("\n"),
    inputSchema: schema({
      ...DRAWING,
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
      pieces: {
        type: "array",
        items: { type: "object", properties: { name: { type: "string" }, x: number(), y: number() }, required: ["name", "x", "y"] },
      },
    }),
    annotations: CHANGE,
    run: async (args) => {
      const drawing = await getDrawing(args.drawingId);
      const { project } = drawing;
      if (project.mode !== "pixel-art") throw new ToolError("Este dibujo no es de Pixel Art: usa draw.");
      // Una celda pintada dos veces: vale la última
      const last = new Map(readCells(args, project).map((c) => [`${c.x},${c.y}`, c]));
      return addCells(drawing, layerName(args), [...last.values()]);
    },
  },
  {
    name: "list_elements",
    title: "Ver los elementos",
    description:
      "Lo que hay dibujado en Canvas o Vectorial, de abajo arriba: id, tipo, zona que ocupa, colores, letra, giro y grupo. Un dibujo a mano tiene cientos de trazos: pide solo los tipos que te interesen. types dice cuántos hay de cada uno.",
    inputSchema: schema({
      ...DRAWING,
      layer: { type: "string", description: "Solo los de esta capa" },
      types: { type: "array", items: { type: "string", enum: LISTED_TYPES }, description: "Solo de estos tipos. Sin valor: todos" },
      limit: number(`Cuántos como mucho. Por defecto ${USUAL_LISTED}; ${MAX_LISTED} es el tope`),
      offset: number("Cuántos saltarse, para seguir donde se quedó. Por defecto 0"),
    }),
    annotations: LOOK,
    run: async (args) => {
      const drawing = await sceneDrawing(args);
      await loadProjectImages(drawing.project); // sus letras, para medir bien
      const only = args.layer == null ? null : needsLayer(drawing, args.layer).id;
      const types = args.types == null
        ? null
        : new Set(list(args, "types", LISTED_TYPES.length).map((type) => oneOf({ types: type }, "types", LISTED_TYPES)));
      const limit = Math.round(optionalNum(args, "limit", 1, MAX_LISTED) ?? USUAL_LISTED);
      const offset = Math.round(optionalNum(args, "offset", 0) ?? 0);
      const inLayers = elementsOf(drawing).filter((l) => !only || l.id === only)
        .flatMap((l) => l.content.map((el) => ({ layer: l.name, el })));
      const counts: Record<string, number> = {};
      for (const { el } of inLayers) counts[typeName(el.type)] = (counts[typeName(el.type)] ?? 0) + 1;
      const found = types ? inLayers.filter(({ el }) => types.has(typeName(el.type))) : inLayers;
      const elements = found.slice(offset, offset + limit).map(({ layer, el }) => ({
        id: el.id,
        layer,
        type: typeName(el.type),
        box: boxOf(el),
        ...("color" in el && { color: el.color }),
        ...("fill" in el && { fill: el.fill, stroke: el.stroke }),
        ...(el.type === "text" && {
          text: el.text,
          size: round(el.size),
          ...(el.font && { font: el.font }),
          ...(el.latex && { latex: true }),
          ...(el.maxWidth && { maxWidth: round(el.maxWidth) }),
        }),
        ...("rotation" in el && el.rotation && { rotation: round(el.rotation) }),
        ...(el.type === "stroke" && el.erase && { eraser: true }),
        ...(el.group && { group: el.group }),
        ...(el.locked && { locked: true }),
      }));
      return json({ total: found.length, types: counts, box: "[x, y, ancho, alto]", elements });
    },
  },
  {
    name: "edit_elements",
    title: "Cambiar elementos",
    description: [
      "Mueve o cambia elementos ya dibujados (Canvas y Vectorial). Si algo no vale para el tipo de uno, da error y no se cambia ninguno.",
      "Un grupo entero se mueve con dx, dy: x, y pondrían cada parte en el mismo sitio.",
      "Valen para todos: x, y, dx, dy, opacity, order. width y height: todos menos text, que usa size y maxWidth.",
      "fill, gradient: rect, ellipse y path. stroke, strokeWidth: también line. color: stroke, text y las zonas del bote.",
      "size: text y stroke. text, spans, font, bold, italic, align, maxWidth, lineHeight: text. radius: rect e image.",
      "rotation: rect, ellipse, text e image. shadow, glow: todos menos stroke y las zonas del bote.",
      "null quita fill, stroke, gradient, shadow, glow o maxWidth. Devuelve la box de cada uno.",
    ].join("\n"),
    inputSchema: schema(
      {
        ...DRAWING,
        ids: IDS,
        x: number("Dónde queda su esquina de arriba a la izquierda, sin contar el borde ni el giro"),
        y: number("Dónde queda su esquina de arriba a la izquierda, sin contar el borde ni el giro"),
        dx: number("Cuánto se mueve a la derecha"),
        dy: number("Cuánto se mueve hacia abajo"),
        width: number("Ancho, sin contar el borde. Una imagen no se deforma si solo se da un lado"),
        height: number("Alto, sin contar el borde"),
        size: number("Tamaño de letra, o grosor del trazo"),
        color: hex("Color de los trazos, textos y zonas pintadas"),
        fill: orNull(hex("Relleno de las formas; null = sin relleno")),
        stroke: orNull(hex("Borde de las formas; null = sin borde")),
        strokeWidth: number(),
        text: string("Texto nuevo, para los de tipo text. En LaTeX si el elemento tiene latex"),
        bold: { type: "boolean" },
        italic: { type: "boolean" },
        radius: number("Esquinas redondeadas"),
        rotation: number("Grados, alrededor de su centro. Es el giro final, no cuánto gira"),
        ...LOOKS,
        maxWidth: orNull(LOOKS.maxWidth),
        gradient: orNull(LOOKS.gradient),
        shadow: orNull(LOOKS.shadow),
        glow: orNull(LOOKS.glow),
        order: { type: "string", enum: ORDERS, description: "Delante de todo, uno adelante, uno atrás o detrás de todo, dentro de su capa" },
      },
      ["ids"],
    ),
    annotations: CHANGE,
    run: async (args) => {
      const drawing = await sceneDrawing(args);
      const change = readEdit(args, drawing.project.mode);
      const order = args.order == null ? undefined : oneOf(args, "order", ORDERS);
      if (!order && !EDITABLE.some((name) => args[name] !== undefined)) {
        throw new ToolError("Falta qué cambiar.");
      }
      // Se prueba antes: sin su letra o con una fórmula rota, saldría mal
      const trial = wanted(drawing, args).map(change);
      if (args.text !== undefined) await checkFormulas(trial);
      await loadTextFonts(trial);
      drawing.check();
      const found = wanted(drawing, args);
      changeElements(drawing, found, change, order);
      const ids = new Set(found.map((el) => el.id));
      const now = elementsOf(drawing).flatMap((l) => l.content).filter((el) => ids.has(el.id));
      const asked = new Set(args.ids as unknown[]);
      return json({ changed: now.length, elements: boxes(now, (group) => asked.has(group)) });
    },
  },
  {
    name: "delete_elements",
    title: "Quitar elementos",
    description: "Quita elementos del dibujo abierto (Canvas y Vectorial). Se puede deshacer con undo.",
    inputSchema: schema({ ...DRAWING, ids: IDS }, ["ids"]),
    annotations: CHANGE,
    run: async (args) => {
      const drawing = await sceneDrawing(args);
      const found = wanted(drawing, args);
      changeElements(drawing, found, () => null);
      return `Quitados ${found.length} elementos.`;
    },
  },
  {
    name: "list_fonts",
    title: "Ver las letras",
    description: "Las letras que valen en «font»: las de la app y las que ha subido la persona. También vale el nombre de cualquiera instalada en el equipo.",
    inputSchema: schema({}),
    annotations: LOOK,
    run: async () => {
      const mode: Mode = getApp().project?.mode ?? "canvas";
      return json({ app: TEXT_FONTS, own: ownFonts(mode).map((m) => m.name) });
    },
  },
  {
    name: "edit_layer",
    title: "Cambiar una capa",
    description: "Cambia el nombre, la opacidad o si se ve una capa. Para crear una, dibuja en ella con draw o draw_pixels.",
    inputSchema: schema(
      {
        ...DRAWING,
        layer: { type: "string", description: "Su nombre" },
        name: { type: "string", description: "Nombre nuevo" },
        opacity: number("0-1"),
        visible: { type: "boolean" },
      },
      ["layer"],
    ),
    annotations: CHANGE,
    run: async (args) => {
      const drawing = await getDrawing(args.drawingId);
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
    inputSchema: schema({ ...DRAWING, color: hex("Color del fondo") }, ["color"]),
    annotations: CHANGE,
    run: async (args) => {
      const { layers, project } = await getDrawing(args.drawingId);
      layers.setBackground(allowedColor(project, color(args.color, "color")));
      return "Hecho.";
    },
  },
  {
    name: "undo",
    title: "Deshacer",
    description: "Deshace el último cambio del dibujo abierto, sea de la IA o de la persona. Es lo mismo que Ctrl+Z.",
    inputSchema: schema(DRAWING),
    annotations: CHANGE,
    run: async (args) => {
      const { editor, layers } = await getDrawing(args.drawingId);
      const before = layers.contents();
      editor.undo();
      return layers.contents() === before ? "No había nada que deshacer." : "Deshecho.";
    },
  },
  {
    name: "save_drawing",
    title: "Guardar",
    description: "Guarda en la galería el dibujo abierto, con todos los cambios que tenga. Es lo mismo que Ctrl+S.",
    inputSchema: schema(DRAWING),
    annotations: CHANGE,
    run: async (args) => {
      openProject(args.drawingId);
      await settled();
      openProject(args.drawingId);
      await getApp().save();
      return "Guardado.";
    },
  },
  ...PIECE_TOOLS,
  ...LIBRARY_TOOLS,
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
