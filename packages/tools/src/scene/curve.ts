// Cambiar los nodos de una curva: añadir, quitar, suavizar y convertir formas en curva.
import { distance, rotatePoint, type Point } from "@dottosora/core";
import type { BezierNode } from "@dottosora/vector";
import { centerOf, type SceneElement } from "./elements";

export type CurveElement = Extract<SceneElement, { type: "bezier" }>;

/** Tirador que imita un cuarto de círculo con una curva Bézier */
const ARC = 0.5523;

const mix = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Rectángulo, elipse o línea → curva con el mismo aspecto. null = no se puede */
export function toCurve(el: SceneElement): CurveElement | null {
  if (el.type !== "rect" && el.type !== "ellipse" && el.type !== "line") return null;
  const { id, locked, hidden, group, fill, stroke, strokeWidth, opacity, dash, round, gradient, shadow, glow } = el;
  const base = {
    id, locked, hidden, group, fill, stroke, strokeWidth, opacity, dash, round, gradient, shadow, glow,
    type: "bezier" as const,
  };
  const corner = (x: number, y: number): BezierNode => ({ point: { x, y }, in: null, out: null });
  if (el.type === "line") {
    return { ...base, nodes: [el.from, el.to].map((p) => corner(p.x, p.y)), closed: false };
  }

  let nodes: BezierNode[];
  if (el.type === "ellipse") {
    const { cx, cy, rx, ry } = el;
    // Un nodo en cada extremo, con los tiradores a lo largo del borde
    nodes = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => {
      const point = { x: cx + x * rx, y: cy + y * ry };
      const by = { x: -y * rx * ARC, y: x * ry * ARC };
      return {
        point,
        in: { x: point.x - by.x, y: point.y - by.y },
        out: { x: point.x + by.x, y: point.y + by.y },
      };
    });
  } else {
    const { x, y, width: w, height: h } = el;
    const r = Math.min(el.radius ?? 0, w / 2, h / 2);
    const k = r * (1 - ARC); // del tirador a la esquina
    const at = (px: number, py: number) => ({ x: px, y: py });
    nodes =
      r > 0
        ? [
            { point: at(x + r, y), in: at(x + k, y), out: null },
            { point: at(x + w - r, y), in: null, out: at(x + w - k, y) },
            { point: at(x + w, y + r), in: at(x + w, y + k), out: null },
            { point: at(x + w, y + h - r), in: null, out: at(x + w, y + h - k) },
            { point: at(x + w - r, y + h), in: at(x + w - k, y + h), out: null },
            { point: at(x + r, y + h), in: null, out: at(x + k, y + h) },
            { point: at(x, y + h - r), in: at(x, y + h - k), out: null },
            { point: at(x, y + r), in: null, out: at(x, y + k) },
          ]
        : [corner(x, y), corner(x + w, y), corner(x + w, y + h), corner(x, y + h)];
  }
  // La curva no guarda el giro: se aplica a sus puntos
  const { rotation } = el;
  if (rotation) {
    const center = centerOf(el);
    const turn = (p: Point) => rotatePoint(p, center, rotation);
    nodes = nodes.map((n) => ({
      point: turn(n.point),
      in: n.in && turn(n.in),
      out: n.out && turn(n.out),
    }));
  }
  return { ...base, nodes, closed: true };
}

/** Añade un nodo donde la curva pasa más cerca del punto. null = está lejos */
export function addNode(el: CurveElement, p: Point, near: number): CurveElement | null {
  const { nodes, closed } = el;
  let best = { distance: near, segment: -1, t: 0 };
  const segments = closed ? nodes.length : nodes.length - 1;
  for (let segment = 0; segment < segments; segment++) {
    const a = nodes[segment], b = nodes[(segment + 1) % nodes.length];
    for (let i = 1; i < 50; i++) {
      const d = distance(p, split(a, b, i / 50).point);
      if (d < best.distance) best = { distance: d, segment, t: i / 50 };
    }
  }
  if (best.segment < 0) return null;

  const i = best.segment, j = (i + 1) % nodes.length;
  const cut = split(nodes[i], nodes[j], best.t);
  const next = [...nodes];
  next[i] = { ...nodes[i], out: cut.outA };
  next[j] = { ...next[j], in: cut.inB };
  next.splice(i + 1, 0, { point: cut.point, in: cut.in, out: cut.out });
  return { ...el, nodes: next };
}

/** Parte un tramo en dos sin cambiar su forma (algoritmo de De Casteljau) */
function split(a: BezierNode, b: BezierNode, t: number) {
  const p1 = a.out ?? a.point, p2 = b.in ?? b.point;
  const q0 = mix(a.point, p1, t), q1 = mix(p1, p2, t), q2 = mix(p2, b.point, t);
  const r0 = mix(q0, q1, t), r1 = mix(q1, q2, t);
  const straight = !a.out && !b.in;
  return {
    point: straight ? mix(a.point, b.point, t) : mix(r0, r1, t),
    in: straight ? null : r0,
    out: straight ? null : r1,
    outA: a.out && q0,
    inB: b.in && q2,
  };
}

/** null = no quedaría curva */
export function removeNode(el: CurveElement, index: number): CurveElement | null {
  if (el.nodes.length <= 2) return null;
  return { ...el, nodes: el.nodes.filter((_, i) => i !== index) };
}

/** Esquina ↔ curva */
export function toggleSmooth(el: CurveElement, index: number): CurveElement {
  const { nodes } = el;
  const node = nodes[index];
  let next: BezierNode = { point: node.point, in: null, out: null };
  if (!node.in && !node.out) {
    // Tiradores paralelos a la línea que une sus vecinos
    const before = nodes.at(index - 1) ?? node, after = nodes[(index + 1) % nodes.length];
    const by = { x: (after.point.x - before.point.x) / 6, y: (after.point.y - before.point.y) / 6 };
    next = {
      point: node.point,
      in: { x: node.point.x - by.x, y: node.point.y - by.y },
      out: { x: node.point.x + by.x, y: node.point.y + by.y },
    };
  }
  return { ...el, nodes: nodes.map((n, i) => (i === index ? next : n)) };
}
