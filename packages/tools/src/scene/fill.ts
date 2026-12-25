// Bote de pintura. Qué pinta (fillTarget):
//   area       → solo la zona cerrada por las líneas donde se pulsa
//   fill       → la forma entera; un trazo o texto cambia de color
//   stroke     → el borde de la forma
//   background → todo el fondo
import type { Point, Size } from "@dottosora/core";
import type { Tool } from "../tool";
import {
  insideArea, newId, paintElement, replaceElement, topElementAt,
  type AreaElement, type SceneDoc,
} from "./elements";
import { probeRegion, type Seen } from "./region";

/** seen: el dibujo entero. Se rellena en la capa activa, pero cierran las líneas de todas */
export function createFillTool(sheet: Size | null, seen: () => Seen): Tool<SceneDoc> {
  return {
    cursor: "crosshair",
    down(e, host) {
      const doc = host.doc();
      const { color, fillTarget, gap } = host.style();

      if (fillTarget === "background" || seen().elements.length === 0) {
        if (doc.background !== color) host.commit({ ...doc, background: color });
        return;
      }
      if (fillTarget === "area") {
        const next = fillArea(doc, seen(), e.point, color, gap, sheet);
        if (next) host.commit(next);
        return;
      }
      const hit = topElementAt(doc, e.point, 4 / e.scale);
      if (hit && hit.type !== "image") host.commit(replaceElement(doc, paintElement(hit, color, fillTarget)));
    },
  };
}

/** null = la zona está abierta: no se pinta nada, mejor que pintarlo todo */
function fillArea(
  doc: SceneDoc,
  seen: Seen,
  point: Point,
  color: string,
  gap: number,
  sheet: Size | null,
): SceneDoc | null {
  const probe = probeRegion(seen, point, gap, sheet);
  if (!probe) return null;

  // Pulsar encima de una línea o un texto lo cambia de color
  const top = topElementAt(doc, point, 0, { inside: false, locked: true });
  if (probe.painted && top && top.type !== "area" && top.type !== "image" && !insideArea(top, point)) {
    return top.locked ? null : replaceElement(doc, paintElement(top, color, "stroke"));
  }

  const region = probe.region();
  if (!region) return null;

  // Si la zona es el interior de una forma, o algo ya rellenado, se cambia
  // su color: queda un solo elemento, fácil de mover y editar
  const same = doc.elements.findLast((el) => {
    if (el.locked || el.hidden) return false;
    const inside = insideArea(el, point);
    return inside !== null && Math.abs(region.area / inside - 1) < 0.06;
  });
  if (same) return replaceElement(doc, paintElement(same, color, "fill"));

  const area: AreaElement = { id: newId(), type: "area", rings: region.rings, color };
  // Sobre vacío va al fondo, para no tapar las líneas; pero después de la
  // última goma, que si no la borraría. Sobre algo pintado, justo encima.
  const below = probe.painted && top
    ? doc.elements.indexOf(top)
    : doc.elements.findLastIndex((el) => el.type === "stroke" && el.erase);
  return { ...doc, elements: doc.elements.toSpliced(below + 1, 0, area) };
}
