// Puntos que se pueden arrastrar en cada elemento (herramienta "Editar nodos").
import { rotatePoint, type Point } from "@dottosora/core";
import { centerOf, type SceneElement } from "./elements";

export type Handle = {
  point: Point;
  /** Devuelve el elemento con este punto movido */
  move: (to: Point) => SceneElement;
  /** Tirador de una curva: nodo al que va unido */
  anchor?: Point;
  /** Nodo de una curva: su posición en la lista */
  node?: number;
};

/** symmetric: mover un tirador de la curva mueve también el opuesto */
export function handlesOf(el: SceneElement, symmetric = false): Handle[] {
  switch (el.type) {
    case "line":
      return [
        { point: el.from, move: (from) => ({ ...el, from }) },
        { point: el.to, move: (to) => ({ ...el, to }) },
      ];
    case "rect":
    case "image": {
      const left = el.x, top = el.y, right = el.x + el.width, bottom = el.y + el.height;
      const center = centerOf(el), rotation = el.rotation ?? 0;
      const turn = (x: number, y: number) => rotatePoint({ x, y }, center, rotation);
      // Cada esquina se mueve respecto a la opuesta, que se queda quieta
      const corner = (x: number, y: number, ox: number, oy: number): Handle => ({
        point: turn(x, y),
        move: (to) => {
          const fixed = turn(ox, oy);
          const middle = { x: (to.x + fixed.x) / 2, y: (to.y + fixed.y) / 2 };
          // Sin el giro, para medir el ancho y el alto
          const flat = rotatePoint(to, middle, -rotation);
          const width = Math.abs(flat.x - middle.x) * 2;
          const height = Math.abs(flat.y - middle.y) * 2;
          return { ...el, x: middle.x - width / 2, y: middle.y - height / 2, width, height };
        },
      });
      return [
        corner(left, top, right, bottom),
        corner(right, top, left, bottom),
        corner(right, bottom, left, top),
        corner(left, bottom, right, top),
      ];
    }
    case "ellipse": {
      const center = centerOf(el), rotation = el.rotation ?? 0;
      const flat = (to: Point) => rotatePoint(to, center, -rotation);
      return [
        {
          point: rotatePoint({ x: el.cx + el.rx, y: el.cy }, center, rotation),
          move: (to) => ({ ...el, rx: Math.abs(flat(to).x - el.cx) }),
        },
        {
          point: rotatePoint({ x: el.cx, y: el.cy + el.ry }, center, rotation),
          move: (to) => ({ ...el, ry: Math.abs(flat(to).y - el.cy) }),
        },
      ];
    }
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
          node: i,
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
      return []; // trazos a mano, textos y zonas rellenadas no tienen nodos
  }
}
