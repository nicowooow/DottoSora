// Escalar, girar y reordenar elementos. Todo devuelve elementos nuevos.
import { rotatePoint, type Point } from "@dottosora/core";
import {
  centerOf, isRotated,
  type RotatedElement, type SceneDoc, type SceneElement, type TextElement,
} from "./elements";
import { scaleSpans } from "./text-spans";

/** Cambia todos los puntos de un elemento hecho de puntos (trazo, línea, pluma, relleno) */
function mapPoints(
  el: Exclude<SceneElement, RotatedElement>,
  fn: (p: Point) => Point,
): SceneElement {
  const map = <P extends Point>(p: P): P => ({ ...p, ...fn({ x: p.x, y: p.y }) });
  switch (el.type) {
    case "stroke":
      return { ...el, points: el.points.map(map) };
    case "area":
      return { ...el, rings: el.rings.map((ring) => ring.map(map)) };
    case "line":
      return { ...el, from: map(el.from), to: map(el.to) };
    case "bezier":
      return {
        ...el,
        nodes: el.nodes.map((n) => ({
          point: map(n.point),
          in: n.in && map(n.in),
          out: n.out && map(n.out),
        })),
      };
  }
}

/** Escala respecto a un punto fijo. Un factor negativo lo voltea */
export function scaleElement(el: SceneElement, anchor: Point, sx: number, sy: number): SceneElement {
  const map = (p: Point): Point => ({
    x: anchor.x + (p.x - anchor.x) * sx,
    y: anchor.y + (p.y - anchor.y) * sy,
  });
  const mean = Math.sqrt(Math.abs(sx * sy));
  if (!isRotated(el)) {
    const scaled = mapPoints(el, map);
    // Un trazo a mano engorda con el tamaño; el borde de una forma no
    return scaled.type === "stroke" ? { ...scaled, size: scaled.size * mean } : scaled;
  }

  const center = map(centerOf(el));
  // Girado: cuánto toca a cada lado propio de la escala horizontal y vertical
  const angle = ((el.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const kx = Math.hypot(sx * cos, sy * sin);
  const ky = Math.hypot(sx * sin, sy * cos);
  // Al voltear en un solo eje, el giro cambia de sentido
  const rotation = sx * sy < 0 && el.rotation ? -el.rotation : el.rotation;

  if (el.type === "ellipse") {
    return { ...el, cx: center.x, cy: center.y, rx: el.rx * kx, ry: el.ry * ky, rotation };
  }
  if (el.type === "text") {
    // Estirar a lo ancho un texto con ancho máximo cambia por dónde salta de línea
    if (el.maxWidth && ky === 1 && kx !== 1) {
      return keepCorner({ ...el, maxWidth: Math.max(el.size, el.maxWidth * kx) }, map(cornerOf(el)));
    }
    const old = centerOf(el);
    return {
      ...el,
      size: el.size * mean,
      ...(el.maxWidth && { maxWidth: el.maxWidth * mean }),
      ...(el.spans && { spans: scaleSpans(el.spans, mean) }),
      x: center.x - (old.x - el.x) * mean,
      y: center.y - (old.y - el.y) * mean,
      rotation,
    };
  }
  const width = el.width * kx, height = el.height * ky;
  const box = { x: center.x - width / 2, y: center.y - height / 2, width, height, rotation };
  if (el.type === "rect") return { ...el, ...box };
  return {
    ...el,
    ...box,
    flipX: sx < 0 ? !el.flipX : el.flipX,
    flipY: sy < 0 ? !el.flipY : el.flipY,
  };
}

/** Dónde se ve su esquina de arriba a la izquierda, contando el giro */
export const cornerOf = (el: TextElement): Point =>
  rotatePoint({ x: el.x, y: el.y }, centerOf(el), el.rotation ?? 0);

/** Al cambiar de tamaño cambia el centro sobre el que gira: lo coloca para que su esquina quede ahí */
export function keepCorner(el: TextElement, corner: Point): TextElement {
  const now = cornerOf(el);
  return { ...el, x: el.x + corner.x - now.x, y: el.y + corner.y - now.y };
}

/** Gira en grados, en el sentido del reloj */
export function rotateElement(el: SceneElement, pivot: Point, degrees: number): SceneElement {
  if (!isRotated(el)) {
    return mapPoints(el, (p) => rotatePoint(p, pivot, degrees));
  }
  const old = centerOf(el);
  const center = rotatePoint(old, pivot, degrees);
  const dx = center.x - old.x, dy = center.y - old.y;
  const rotation = ((((el.rotation ?? 0) + degrees) % 360) + 360) % 360;
  if (el.type === "ellipse") return { ...el, cx: el.cx + dx, cy: el.cy + dy, rotation };
  return { ...el, x: el.x + dx, y: el.y + dy, rotation };
}

export type Order = "front" | "forward" | "backward" | "back";

/** Cambia qué queda delante. El último de la lista es el de más arriba */
export function reorder(doc: SceneDoc, ids: ReadonlySet<string>, order: Order): SceneDoc {
  const chosen = (el: SceneElement) => ids.has(el.id);
  const rest = doc.elements.filter((el) => !chosen(el));
  if (order === "front") return { ...doc, elements: [...rest, ...doc.elements.filter(chosen)] };
  if (order === "back") return { ...doc, elements: [...doc.elements.filter(chosen), ...rest] };

  const elements = [...doc.elements];
  const step = order === "forward" ? 1 : -1;
  // Desde el lado hacia el que se mueven: así no se adelantan entre ellos
  const from = step === 1 ? elements.length - 1 : 0;
  for (let i = from; i >= 0 && i < elements.length; i -= step) {
    const next = elements[i + step];
    if (chosen(elements[i]) && next && !chosen(next)) {
      [elements[i], elements[i + step]] = [next, elements[i]];
    }
  }
  return { ...doc, elements };
}
