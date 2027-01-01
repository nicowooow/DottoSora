// Llevar al dibujo abierto lo que hay en otros, sin que la IA tenga que leerlo ni redibujarlo.
import { unionRects, type Rect } from "@dottosora/core";
import { copyElements, elementBounds, type SceneElement, type SceneLayer } from "@dottosora/tools";
import { toSceneDoc } from "@/drawing/project-doc";
import { loadSceneAssets } from "@/project/paint-project";
import { sheetSize } from "@/project/sheet";
import { ToolError } from "./app";
import { addElements, boxes, boxOf, byIds, editable, findLayer, sceneDrawing } from "./drawing-parts";
import { liveProject } from "./library-tools";
import { ADD, DRAWING, json, number, schema, string, type Tool } from "./tool";
import { list, num, optionalNum, text } from "./values";

const isErased = (elements: SceneElement[]) => elements.some((el) => el.type === "stroke" && el.erase);

/** ¿Se verá igual con todo en una sola capa? No con transparencia, mezcla, recorte o goma entre capas */
const fitsInOne = (layers: SceneLayer[]) =>
  layers.every((l, i) => l.opacity === 1 && l.blend === "source-over" && (!l.clip || i === 0)) &&
  (layers.length === 1 || !layers.some((l) => isErased(l.content)));

const asGroup = (elements: SceneElement[], group: string) =>
  elements.length > 1 ? elements.map((el) => ({ ...el, group })) : elements;

export const COPY_TOOL: Tool = {
  name: "copy_elements",
  title: "Copiar de otros dibujos",
  description: [
    "Copia en el dibujo abierto lo que se ve en otros de la galería (Canvas y Vectorial), sin abrirlos ni cambiarlos. Es lo más barato para juntar varias hojas en una: no hace falta leerlas ni redibujarlas.",
    "Con varios, los coloca en orden, en columnas: cada uno ocupa lo que su hoja, o lo que tenga dibujado si es infinito. Cada uno queda en un grupo.",
    "Devuelve el id de cada grupo y la zona que ocupa: muévelo con edit_elements, ids: [grupo] y dx, dy. El color de sus hojas no se copia: usa set_background.",
  ].join("\n"),
  inputSchema: schema(
    {
      ...DRAWING,
      from: { type: "array", items: { type: "string" }, maxItems: 50, description: "Ids de los dibujos de donde se copia, en orden. Los da list_drawings" },
      ids: { type: "array", items: { type: "string" }, description: "Solo estos elementos o grupos, si se copia de un único dibujo. Sin valor: todo" },
      x: number("Dónde va la esquina de arriba a la izquierda del primero"),
      y: number("Dónde va la esquina de arriba a la izquierda del primero"),
      columns: number("En cuántas columnas se reparten. Por defecto 1: uno debajo de otro"),
      gap: number("Espacio entre ellos. Por defecto 100"),
      layer: string("Nombre de la capa donde van. Si no existe, se crea. Sin valor: la activa"),
    },
    ["from", "x", "y"],
  ),
  annotations: ADD,
  run: async (args) => {
    const drawing = await sceneDrawing(args);
    const from = list(args, "from", 50);
    const startX = num(args, "x"), startY = num(args, "y");
    const columns = Math.round(optionalNum(args, "columns", 1, 50) ?? 1);
    const gap = optionalNum(args, "gap", 0, 100_000) ?? 100;
    const name = args.layer == null ? null : text(args, "layer");
    if (args.ids != null && from.length > 1) throw new ToolError("«ids» solo vale copiando de un único dibujo.");
    const target = findLayer(drawing, name);
    if (target) editable(target); // antes de leer nada

    const sources: { name: string; background: string; layers: SceneLayer[]; area: Rect }[] = [];
    for (const id of from) {
      const project = await liveProject(id);
      if (project.mode === "pixel-art") throw new ToolError(`«${project.name}» es de Pixel Art: no se puede copiar aquí.`);
      const doc = toSceneDoc(project);
      const chosen = args.ids == null ? null : new Set(byIds(doc.layers.flatMap((l) => l.content), args));
      const layers = doc.layers
        .filter((l) => l.visible)
        .map((l) => ({ ...l, content: l.content.filter((el) => !el.hidden && (!chosen || chosen.has(el))) }))
        .filter((l) => l.content.length > 0);
      if (layers.length === 0) throw new ToolError(`En «${project.name}» no hay nada que se vea. No se ha copiado nada.`);
      const elements = layers.flatMap((l) => l.content);
      await loadSceneAssets(elements); // sin sus letras, mediría mal
      const sheet = chosen ? null : sheetSize(project);
      const area = sheet ? { x: 0, y: 0, ...sheet } : unionRects(elements.map(elementBounds))!;
      sources.push({ name: project.name, background: doc.background, layers, area });
    }
    drawing.check();

    // Cada columna, tan ancha como el más ancho suyo; cada fila, tan alta como el más alto
    const starts = (sizes: number[], start: number) => {
      let at = start;
      return sizes.map((size) => (at += size + gap) - size - gap);
    };
    const most = (side: "width" | "height", inside: (i: number) => boolean) =>
      Math.max(0, ...sources.filter((_, i) => inside(i)).map((s) => s.area[side]));
    const rows = Math.ceil(sources.length / columns);
    const xs = starts(Array.from({ length: columns }, (_, c) => most("width", (i) => i % columns === c)), startX);
    const ys = starts(Array.from({ length: rows }, (_, r) => most("height", (i) => Math.floor(i / columns) === r)), startY);

    const together: SceneElement[] = [];
    const apart: SceneLayer[] = [];
    const placed = sources.map(({ name, layers, area }, i) => {
      const dx = xs[i % columns] - area.x, dy = ys[Math.floor(i / columns)] - area.y;
      const moved = layers.map((l) => ({ ...l, content: copyElements(l.content, dx, dy) }));
      if (fitsInOne(moved)) {
        together.push(...asGroup(moved.flatMap((l) => l.content), crypto.randomUUID()));
        return { name, layers: 0 };
      }
      apart.push(...moved.map((l) => ({
        ...l, name: `${name} · ${l.name}`, locked: false, content: asGroup(l.content, crypto.randomUUID()),
      })));
      return { name, layers: moved.length };
    });

    const added = together.length > 0 ? addElements(drawing, name, together) : null;
    if (apart.length > 0) {
      const { activeId } = drawing.layers.state();
      drawing.layers.addFrom(apart);
      if (activeId) drawing.layers.select(activeId); // que lo siguiente no vaya a una capa de estas
    }
    // Al entrar en una capa nueva cambian de id: se leen de donde quedaron
    const groups = added ? boxes(added.elements, () => true) : [];
    const newLayers = apart.length > 0 ? drawing.layers.contents().slice(-apart.length) as SceneLayer[] : [];
    const copied = placed.map(({ name, layers }) => {
      if (layers === 0) return { from: name, layer: added!.layer, ...groups.shift()! };
      const own = newLayers.splice(0, layers);
      return {
        from: name,
        layers: own.map((l) => l.name),
        ids: own.map((l) => l.content[0].group ?? l.content[0].id),
        box: boxOf(...own.flatMap((l) => l.content)),
      };
    });
    const { background } = drawing.layers.state();
    const others = [...new Set(sources.map((s) => s.background))].filter((c) => c.toUpperCase() !== background.toUpperCase());
    return json({
      copied,
      ...(others.length > 0 && { note: `Sus hojas eran ${others.join(", ")} y este fondo es ${background}: puede no leerse. Cámbialo con set_background si hace falta.` }),
    });
  },
};
