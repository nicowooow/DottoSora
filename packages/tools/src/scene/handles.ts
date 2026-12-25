// Puntos que se pueden arrastrar en cada elemento (herramienta "Editar nodos").
import { rectFromPoints, type Point } from "@dottosora/core";
import type { SceneElement } from "./elements";

export type Handle = {
  point: Point;
  /** Devuelve el elemento con este punto movido */
  move: (to: Point) => SceneElement;
  /** Tirador de una curva: nodo al que va unido */
  anchor?: Point;
};

/** symmetric: mover un tirador de la curva mueve también el opuesto */
export function handlesOf(el: SceneElement, symmetric = false): Handle[] {
  switch (el.type) {
    case "line":
      return [
        { point: el.from, move: (from) => ({ ...el, from }) },
        { point: el.to, move: (to) => ({ ...el, to }) },
      ];
    case "rect": {
      const left = el.x, top = el.y, right = el.x + el.width, bottom = el.y + el.height;
      // Cada esquina se mueve respecto a la opuesta, que se queda quieta
      const corner = (x: number, y: number, ox: number, oy: number): Handle => ({
        point: { x, y },
        move: (to) => ({ ...el, ...rectFromPoints(to, { x: ox, y: oy }) }),
      });
      return [
        corner(left, top, right, bottom),
        corner(right, top, left, bottom),
        corner(right, bottom, left, top),
        corner(left, bottom, right, top),
      ];
    }
    case "ellipse":
      return [
        { point: { x: el.cx + el.rx, y: el.cy }, move: (to) => ({ ...el, rx: Math.abs(to.x - el.cx) }) },
        { point: { x: el.cx, y: el.cy + el.ry }, move: (to) => ({ ...el, ry: Math.abs(to.y - el.cy) }) },
      ];
    case "bezier":
      return el.nodes.flatMap((node, i) => {
        const replace = (next: typeof node): SceneElement => ({
          ...el,
          nodes: el.nodes.map((n, j) => (j === i ? next : n)),
        });
        const list: Handle[] = [];
        for (const side of ["in", "out"] as const) {
          const point = node[side];
          if (point) {
            list.push({
              point,
              anchor: node.point,
              move: (to) => {
                const next = { ...node, [side]: to };
                const other = side === "in" ? "out" : "in";
                if (symmetric && node[other]) {
                  next[other] = { x: node.point.x * 2 - to.x, y: node.point.y * 2 - to.y };
                }
                return replace(next);
              },
            });
          }
        }
        list.push({
          point: node.point,
          move: (to) => {
            // Los tiradores acompañan al nodo
            const shift = (p: Point | null) =>
              p && { x: p.x + to.x - node.point.x, y: p.y + to.y - node.point.y };
            return replace({ point: to, in: shift(node.in), out: shift(node.out) });
          },
        });
        return list;
      });
    default:
      return []; // trazos a mano y textos no tienen nodos
  }
}
