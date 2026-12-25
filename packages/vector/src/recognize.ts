// De un trazo hecho a mano a las formas que podría ser, de más a menos parecida.
// No decide nada: quien lo usa elige la primera o deja elegir al usuario.
import { distance, rotatePoint, type Point } from "@dottosora/core";
import {
  closedLoop, cornerShare, cornersOf, diagonal, errorTo, errorToPolygon, fitCircle, fitEllipse,
  mean, pathLength, resample, sharpCorners, TURN, windingOf,
} from "./recognize-fit";
import type { BezierNode } from "./shapes";

export type FormKind =
  | "line" | "arrow" | "arc" | "polyline"
  | "circle" | "ellipse" | "triangle" | "square" | "rect" | "rhombus" | "quad"
  | "pentagon" | "hexagon" | "star" | "polygon";

/** La forma perfecta, sin colores. rotation en grados, alrededor de su centro */
export type FormGeometry =
  | { type: "line"; from: Point; to: Point; arrow?: "end" }
  | { type: "rect"; x: number; y: number; width: number; height: number; rotation: number }
  | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number; rotation: number }
  | { type: "bezier"; nodes: BezierNode[]; closed: boolean };

export type Form = {
  kind: FormKind;
  /** 0 = idéntica. Por debajo de CLEAR_MATCH se puede dar por buena */
  error: number;
  geometry: FormGeometry;
};

export const CLEAR_MATCH = 0.05;

const SAMPLES = 96;
const MAX_FORMS = 6;
/** Hasta estos grados torcida, se pone derecha */
const STRAIGHTEN = 9;

/** El múltiplo de step más cercano, si está a menos de STRAIGHTEN grados */
const straighten = (degrees: number, step: number, from = 0) => {
  const near = Math.round((degrees - from) / step) * step + from;
  return Math.abs(near - degrees) < Math.min(STRAIGHTEN, step / 3) ? near : degrees;
};
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

const corner = (point: Point): BezierNode => ({ point, in: null, out: null });
const polygon = (points: Point[], closed = true): FormGeometry => ({
  type: "bezier",
  nodes: points.map(corner),
  closed,
});

export function recognizeForms(points: Point[]): Form[] {
  if (points.length < 2 || pathLength(points) === 0) return [];
  const path = resample(points, SAMPLES);
  const loop = closedLoop(path);
  const forms = loop ? closedForms(resample([...loop, loop[0]], SAMPLES + 1).slice(0, -1)) : openForms(path);
  return forms
    .filter((f) => Number.isFinite(f.error))
    .sort((a, b) => a.error - b.error)
    .slice(0, MAX_FORMS);
}

// ---------- Abiertas ----------

function openForms(path: Point[]): Form[] {
  const size = diagonal(path);
  const length = pathLength(path);
  const [from, to] = [path[0], path[path.length - 1]];
  const forms: Form[] = [];

  const chord = distance(from, to);
  if (chord > size * 0.5) {
    forms.push({
      kind: "line",
      // Muchas vueltas alrededor de la recta no son una recta
      error: errorTo(path, [from, to]) / size + 0.3 * Math.max(0, length / chord - 1.08),
      geometry: { type: "line", from, to: straightLine(from, to) },
    });
  }

  const arrow = fitArrow(path);
  if (arrow) forms.push(arrow);

  const circle = fitCircle(path);
  if (circle && circle.r < size * 4) {
    const { center, r } = circle;
    let turned = 0;
    for (let i = 1; i < path.length; i++) turned += angleBetween(center, path[i - 1], path[i]);
    if (Math.abs(turned) > 0.6 && Math.abs(turned) < TURN * 0.95) {
      const start = Math.atan2(from.y - center.y, from.x - center.x);
      const error = Math.sqrt(
        path.reduce((sum, p) => sum + (distance(p, center) - r) ** 2, 0) / path.length,
      );
      forms.push({
        kind: "arc",
        error: error / size + 0.016,
        geometry: { type: "bezier", nodes: arcNodes(center, r, start, turned), closed: false },
      });
    }
  }

  // Con las esquinas justas: una más tiene que mejorar bastante
  let best: Form | null = null;
  for (let count = 3; count <= 8; count++) {
    const line = sharpCorners(path, cornersOf(path, count, false), false);
    const error = errorTo(path, line) / size + 0.018 + 0.007 * (count - 2);
    if (!best || error < best.error) best = { kind: "polyline", error, geometry: polygon(line, false) };
  }
  if (best) forms.push(best);
  return forms;
}

/** Casi horizontal, vertical o a 45°: del todo */
function straightLine(from: Point, to: Point): Point {
  const angle = toDegrees(Math.atan2(to.y - from.y, to.x - from.x));
  const near = Math.round(angle / 45) * 45;
  if (Math.abs(near - angle) > 4) return to;
  const length = distance(from, to), a = (near * Math.PI) / 180;
  return { x: from.x + Math.cos(a) * length, y: from.y + Math.sin(a) * length };
}

const angleBetween = (center: Point, a: Point, b: Point) => {
  const turn = Math.atan2(b.y - center.y, b.x - center.x) - Math.atan2(a.y - center.y, a.x - center.x);
  return turn - TURN * Math.round(turn / TURN);
};

/** De un solo trazo: el palo y luego la punta, a los dos lados */
function fitArrow(path: Point[]): Form | null {
  const from = path[0];
  // La punta es lo más lejano del principio.
  const away = path.map((p) => distance(from, p));
  const farthest = Math.max(...away);
  // La primera vez que se llega: al dibujar la punta se vuelve a pasar por ahí
  let tipAt = away.findIndex((d) => d > farthest * 0.94);
  while (tipAt + 1 < path.length && away[tipAt + 1] > away[tipAt]) tipAt++;
  const tip = path[tipAt];
  const shaft = path.slice(0, tipAt + 1), head = path.slice(tipAt);
  const length = distance(from, tip);
  if (head.length < 6 || length === 0 || pathLength(head) < length * 0.25) return null;
  const x = (tip.x - from.x) / length, y = (tip.y - from.y) / length;
  const along = head.map((p) => (tip.x - p.x) * x + (tip.y - p.y) * y);
  const aside = head.map((p) => (p.x - tip.x) * y - (p.y - tip.y) * x);
  const left = Math.max(...aside), right = -Math.min(...aside);
  const back = Math.max(...along);
  if (Math.min(left, right) < length * 0.06 || back > length * 0.6 || back < length * 0.08) return null;
  const lopsided = Math.abs(left - right) / (left + right);
  return {
    kind: "arrow",
    error: errorTo(shaft, [from, tip]) / length + 0.02 * lopsided,
    geometry: { type: "line", from, to: straightLine(from, tip), arrow: "end" },
  };
}

function arcNodes(center: Point, r: number, start: number, turned: number): BezierNode[] {
  const parts = Math.ceil(Math.abs(turned) / (Math.PI / 2));
  const step = turned / parts;
  const handle = (4 / 3) * Math.tan(step / 4) * r;
  return Array.from({ length: parts + 1 }, (_, i) => {
    const a = start + step * i;
    const point = { x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r };
    const dx = -Math.sin(a) * handle, dy = Math.cos(a) * handle;
    return {
      point,
      in: i > 0 ? { x: point.x - dx, y: point.y - dy } : null,
      out: i < parts ? { x: point.x + dx, y: point.y + dy } : null,
    };
  });
}

// ---------- Cerradas ----------

function closedForms(loop: Point[]): Form[] {
  const size = diagonal(loop);
  const length = pathLength([...loop, loop[0]]);
  const forms: Form[] = [];
  /** extra: lo que tiene que mejorar una forma más libre para ganar a la sencilla */
  // outline: tal como se dibujó, sin enderezar; si no, contaría como error
  const add = (kind: FormKind, outline: Point[], extra: number, geometry: FormGeometry) => {
    const around = pathLength([...outline, outline[0]]);
    forms.push({
      kind,
      // Un garabato da muchas más vueltas que la forma
      error: errorToPolygon(loop, outline) / size + extra + 0.12 * Math.max(0, length / around - 1.12),
      geometry,
    });
  };

  // Estrella sin levantar la mano: sus líneas se cruzan y no vale nada de lo demás
  const crossed = sharpCorners(loop, cornersOf(loop, 5, true), true);
  if (Math.abs(windingOf(crossed) - 2) < 0.1) {
    const { center, r, angle } = regular(crossed.map((_, i) => crossed[(i * 3) % 5]));
    const outer = ring(center, r, angle, 5);
    add("star", outer.map((_, i) => outer[(i * 2) % 5]), 0, polygon(starPoints(center, r, 0.382, angle, 5)));
  }

  const oval = fitEllipse(loop);
  if (oval) {
    const { center: { x: cx, y: cy }, rx, ry } = oval;
    const r = Math.sqrt(rx * ry);
    const drawn = toDegrees(oval.angle), rotation = straighten(drawn, 90);
    // Al revés que abajo: si gira de golpe, no es una curva
    const angular = 0.05 * Math.max(0, (cornerShare(loop, cornersOf(loop, 6, true)) - 0.75) / 0.25);
    add("circle", ellipsePoints(cx, cy, r, r, 0), angular, {
      type: "ellipse", cx, cy, rx: r, ry: r, rotation: 0,
    });
    add("ellipse", ellipsePoints(cx, cy, rx, ry, drawn), 0.018 + angular, {
      type: "ellipse", cx, cy, rx, ry, rotation,
    });
  }

  const share = new Map<number, number>();
  const cornersFor = (count: number) => {
    const at = cornersOf(loop, count, true);
    // Una curva también se parece a un polígono de muchos lados: se mira si gira de golpe
    share.set(count, 0.14 * Math.max(0, 0.9 - cornerShare(loop, at)));
    return sharpCorners(loop, at, true);
  };

  const three = cornersFor(3);
  add("triangle", three, share.get(3)!, polygon(levelled(three)));

  const four = cornersFor(4);
  addQuads(four, share.get(4)!, add);

  for (const [count, kind] of [[5, "pentagon"], [6, "hexagon"]] as const) {
    const found = cornersFor(count);
    const { center, r, angle, drawn } = regular(found);
    add(kind, ring(center, r, drawn, count), 0.01 + share.get(count)!, polygon(ring(center, r, angle, count)));
  }

  const ten = sharpCorners(loop, cornersOf(loop, 10, true), true);
  const star = fitStar(ten);
  if (star) add("star", star.drawn, 0, polygon(star.points));

  // Lo que no es ninguna de las de arriba, con los lados que tenga
  let free: { points: Point[]; error: number } | null = null;
  for (let count = 5; count <= 9; count++) {
    const points = cornersFor(count);
    const error = errorToPolygon(loop, points) / size + 0.022 + 0.004 * count + share.get(count)!;
    if (!free || error < free.error) free = { points, error };
  }
  if (free) forms.push({ kind: "polygon", error: free.error, geometry: polygon(free.points) });
  return forms;
}

type Add = (kind: FormKind, outline: Point[], extra: number, geometry: FormGeometry) => void;

function addQuads(corners: Point[], curved: number, add: Add) {
  const center = mean(corners);
  const sides = corners.map((p, i) => {
    const next = corners[(i + 1) % 4];
    return { angle: Math.atan2(next.y - p.y, next.x - p.x), length: distance(p, next) };
  });
  // Dirección media de los 4 lados, contando igual los que están a 90°
  const tilt = toDegrees(
    Math.atan2(
      sides.reduce((sum, s) => sum + Math.sin(s.angle * 4) * s.length, 0),
      sides.reduce((sum, s) => sum + Math.cos(s.angle * 4) * s.length, 0),
    ) / 4,
  );
  const rotation = straighten(tilt, 90);
  const flat = corners.map((p) => rotatePoint(p, center, -tilt));
  /** La media de los dos de cada lado */
  const edges = (axis: "x" | "y") => {
    const [a, b, c, d] = flat.map((p) => p[axis]).sort((m, n) => m - n);
    return [(a + b) / 2, (c + d) / 2];
  };
  const [x0, x1] = edges("x"), [y0, y1] = edges("y");
  // El centro del rectángulo recto, llevado a su sitio
  const middle = rotatePoint({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, center, tilt);
  const box = (width: number, height: number) => {
    const x = middle.x - width / 2, y = middle.y - height / 2;
    const outline = [
      { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height },
    ].map((p) => rotatePoint(p, middle, tilt));
    return { outline, geometry: { type: "rect", x, y, width, height, rotation } as const };
  };
  const rect = box(x1 - x0, y1 - y0);
  add("rect", rect.outline, 0.014 + curved, rect.geometry);
  const side = (x1 - x0 + y1 - y0) / 2;
  const square = box(side, side);
  add("square", square.outline, curved, square.geometry);

  // Rombo: las diagonales se cruzan en ángulo recto y por la mitad
  const [a, b, c, d] = corners;
  const long = distance(a, c) / 2, wide = distance(b, d) / 2;
  const drawn = toDegrees(Math.atan2(c.y - a.y, c.x - a.x));
  const rhombus = (axis: number) => [
    { x: center.x - long, y: center.y }, { x: center.x, y: center.y - wide },
    { x: center.x + long, y: center.y }, { x: center.x, y: center.y + wide },
  ].map((p) => rotatePoint(p, center, axis));
  add("rhombus", rhombus(drawn), 0.01 + curved, polygon(rhombus(straighten(drawn, 90))));

  add("quad", corners, 0.026 + curved, polygon(levelled(corners)));
}

/** Los lados casi horizontales o verticales, del todo */
function levelled(points: Point[]): Point[] {
  const out = points.map((p) => ({ ...p }));
  out.forEach((p, i) => {
    const next = out[(i + 1) % out.length];
    const angle = Math.abs(toDegrees(Math.atan2(next.y - p.y, next.x - p.x))) % 180;
    if (Math.min(angle, 180 - angle) < STRAIGHTEN) p.y = next.y = (p.y + next.y) / 2;
    else if (Math.abs(angle - 90) < STRAIGHTEN) p.x = next.x = (p.x + next.x) / 2;
  });
  return out;
}

/** Centro, radio y giro del polígono regular más parecido */
function regular(points: Point[]) {
  const center = mean(points), count = points.length;
  const r = points.reduce((sum, p) => sum + distance(p, center), 0) / count;
  let sin = 0, cos = 0;
  for (const p of points) {
    const a = Math.atan2(p.y - center.y, p.x - center.x) * count;
    sin += Math.sin(a);
    cos += Math.cos(a);
  }
  const turned = toDegrees(Math.atan2(sin, cos) / count);
  // Con una punta o un lado justo arriba
  const angle = (straighten(turned, 180 / count, -90) * Math.PI) / 180;
  return { center, r, angle, drawn: (turned * Math.PI) / 180 };
}

const ring = (center: Point, r: number, angle: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i) => ({
    x: center.x + Math.cos(angle + (TURN * i) / count) * r,
    y: center.y + Math.sin(angle + (TURN * i) / count) * r,
  }));

function starPoints(center: Point, r: number, inner: number, angle: number, tips: number): Point[] {
  const outside = ring(center, r, angle, tips);
  const inside = ring(center, r * inner, angle + Math.PI / tips, tips);
  return outside.flatMap((p, i) => [p, inside[i]]);
}

/** Estrella por su contorno: las esquinas se alternan entre lejos y cerca del centro */
function fitStar(corners: Point[]): { points: Point[]; drawn: Point[] } | null {
  const center = mean(corners);
  const reach = corners.map((p) => distance(p, center));
  const half = (odd: number) => corners.filter((_, i) => i % 2 === odd);
  const radius = (odd: number) =>
    reach.filter((_, i) => i % 2 === odd).reduce((sum, r) => sum + r, 0) / (corners.length / 2);
  const tipsAt = radius(0) > radius(1) ? 0 : 1;
  const inner = radius(1 - tipsAt) / radius(tipsAt);
  // Todas las de fuera, más lejos que cualquiera de dentro
  const tips = reach.filter((_, i) => i % 2 === tipsAt), dents = reach.filter((_, i) => i % 2 !== tipsAt);
  if (inner < 0.2 || inner > 0.8 || Math.min(...tips) < Math.max(...dents)) return null;
  const { r, angle, drawn } = regular(half(tipsAt));
  const star = (at: number) => starPoints(center, r, inner, at, corners.length / 2);
  return { points: star(angle), drawn: star(drawn) };
}

// ---------- Contorno ----------

const ellipsePoints = (cx: number, cy: number, rx: number, ry: number, rotation: number, count = 72) =>
  ring({ x: 0, y: 0 }, 1, -Math.PI / 2, count).map((p) =>
    rotatePoint({ x: cx + p.x * rx, y: cy + p.y * ry }, { x: cx, y: cy }, rotation),
  );

/** Puntos por donde pasaría una mano perfecta, para dibujarla con un pincel */
export function formOutline(geometry: FormGeometry, step: number): Point[] {
  switch (geometry.type) {
    case "line": {
      const { from, to } = geometry;
      if (!geometry.arrow) return along([from, to], step);
      const length = distance(from, to), size = Math.min(length * 0.3, Math.max(step * 8, length * 0.18));
      const back = { x: to.x - ((to.x - from.x) / length) * size, y: to.y - ((to.y - from.y) / length) * size };
      return along([from, to, rotatePoint(back, to, 32), to, rotatePoint(back, to, -32)], step);
    }
    case "rect": {
      const { x, y, width, height, rotation } = geometry;
      const center = { x: x + width / 2, y: y + height / 2 };
      const corners = [
        { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }, { x, y },
      ];
      return along(corners.map((p) => rotatePoint(p, center, rotation)), step);
    }
    case "ellipse": {
      const { cx, cy, rx, ry, rotation } = geometry;
      const count = Math.max(24, Math.ceil((Math.PI * (rx + ry)) / step));
      const points = ellipsePoints(cx, cy, rx, ry, rotation, count);
      return [...points, points[0]];
    }
    case "bezier": {
      const nodes = geometry.closed ? [...geometry.nodes, geometry.nodes[0]] : geometry.nodes;
      return nodes.slice(1).flatMap((b, i) => {
        const a = nodes[i];
        const part = a.out || b.in ? curvePoints(a, b, step) : along([a.point, b.point], step);
        return i === 0 ? part : part.slice(1);
      });
    }
  }
}

function along(corners: Point[], step: number): Point[] {
  return corners.slice(1).flatMap((to, i) => {
    const from = corners[i];
    const count = Math.max(1, Math.ceil(distance(from, to) / step));
    const part = Array.from({ length: count + 1 }, (_, n) => ({
      x: from.x + ((to.x - from.x) * n) / count,
      y: from.y + ((to.y - from.y) * n) / count,
    }));
    return i === 0 ? part : part.slice(1);
  });
}

function curvePoints(a: BezierNode, b: BezierNode, step: number): Point[] {
  const [p0, p1, p2, p3] = [a.point, a.out ?? a.point, b.in ?? b.point, b.point];
  const count = Math.max(8, Math.ceil(pathLength([p0, p1, p2, p3]) / step));
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, u = 1 - t;
    const at = (axis: "x" | "y") =>
      u ** 3 * p0[axis] + 3 * u * u * t * p1[axis] + 3 * u * t * t * p2[axis] + t ** 3 * p3[axis];
    return { x: at("x"), y: at("y") };
  });
}
