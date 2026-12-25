// Path SVG ("M 0 0 C ...") → curvas que se pueden editar. Una por cada trozo (M).
import type { Point } from "@dottosora/core";
import type { SceneElement } from "@dottosora/tools";
import { ToolError } from "./app";

type Node = Extract<SceneElement, { type: "bezier" }>["nodes"][number];
export type Curve = { nodes: Node[]; closed: boolean };

type Handle = { point: Point; of: "C" | "Q" };

/** Cuántos números lleva cada orden */
const SIZES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 };

export function parsePath(d: string): Curve[] {
  const parts = d.match(/[a-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const curves: Curve[] = [];
  let curve: Curve | null = null;
  let at: Point = { x: 0, y: 0 }, start = at;
  /** El último tirador, para S y T */
  let handle = null as Handle | null;
  let command = "";
  let i = 0;

  const curveTo = (c1: Point | null, c2: Point | null, end: Point) => {
    if (!curve) curves.push((curve = { nodes: [{ point: at, in: null, out: null }], closed: false }));
    curve.nodes.at(-1)!.out = c1;
    curve.nodes.push({ point: end, in: c2, out: null });
    at = end;
  };
  const mirrored = (of: "C" | "Q"): Point =>
    handle?.of === of ? { x: 2 * at.x - handle.point.x, y: 2 * at.y - handle.point.y } : at;
  const quadratic = (q: Point, end: Point) => {
    const toward = (p: Point) => ({ x: p.x + (q.x - p.x) * (2 / 3), y: p.y + (q.y - p.y) * (2 / 3) });
    curveTo(toward(at), toward(end), end);
    handle = { point: q, of: "Q" };
  };

  while (i < parts.length) {
    if (/[a-z]/i.test(parts[i])) command = parts[i++];
    else if (command === "" || /z/i.test(command)) throw new ToolError(`Path no válido cerca de «${parts[i]}».`);
    const kind = command.toUpperCase();
    const size = SIZES[kind];
    if (size === undefined) {
      throw new ToolError(`El path usa «${command}», que no se admite: usa M, L, H, V, C, S, Q, T y Z.`);
    }
    const n = parts.slice(i, i + size).map(Number);
    if (n.length < size || n.some(Number.isNaN)) throw new ToolError(`Al path le faltan números en «${command}».`);
    i += size;
    const from = command === kind ? { x: 0, y: 0 } : at; // minúscula = desde donde está
    const p = (k: number): Point => ({ x: from.x + n[k], y: from.y + n[k + 1] });
    const before: Handle | null = handle;

    if (kind === "M") {
      at = start = p(0);
      curve = null;
      command = command === "M" ? "L" : "l"; // los siguientes pares son rectas
    } else if (kind === "L") curveTo(null, null, p(0));
    else if (kind === "H") curveTo(null, null, { x: from.x + n[0], y: at.y });
    else if (kind === "V") curveTo(null, null, { x: at.x, y: from.y + n[0] });
    else if (kind === "C" || kind === "S") {
      const c1 = kind === "C" ? p(0) : mirrored("C");
      const c2 = p(size - 4);
      curveTo(c1, c2, p(size - 2));
      handle = { point: c2, of: "C" };
    } else if (kind === "Q") quadratic(p(0), p(2));
    else if (kind === "T") quadratic(mirrored("Q"), p(0));
    else if (curve) {
      const { nodes } = curve as Curve;
      const first = nodes[0], last = nodes.at(-1)!;
      // Ya volvió al principio: sobra el nodo repetido
      if (nodes.length > 2 && Math.hypot(first.point.x - last.point.x, first.point.y - last.point.y) < 0.01) {
        first.in = last.in;
        nodes.pop();
      }
      (curve as Curve).closed = true;
      curve = null;
      at = start;
    }
    if (handle === before) handle = null;
  }
  if (curves.length === 0) throw new ToolError("El path no dibuja nada.");
  return curves;
}
