// Cómo se pinta cada tipo de pincel. Un trazo son una o varias CAPAS (paths
// SVG con su transparencia), y no píxeles sueltos: así se ve nítido con
// cualquier zoom y se puede exportar a .svg.
//   sin tipo   = tinta: una capa lisa
//   airbrush   = aerógrafo: capas cada vez más finas, se difumina hacia fuera
//   watercolor = acuarela: capas con el borde movido, como agua que se corre
//   chalk      = tiza: una capa con textura gruesa (grain.ts)
//   stamp      = punta propia: va aparte, en tips.ts. Si no está cargada, tinta
import type { Point } from "@dottosora/core";
import { strokeOutline, outlineToSvgPath, type Stroke } from "./stroke";

export type BrushType = "airbrush" | "watercolor" | "chalk" | "stamp";

export type StrokeLayer = {
  /** Path SVG */
  d: string;
  /** 0–1 */
  alpha: number;
  /** Con valor se traza la línea con ese grosor; sin él se rellena la forma */
  lineWidth?: number;
};

export function strokeLayers(stroke: Stroke): StrokeLayer[] {
  switch (stroke.brush) {
    case "airbrush":
      return airbrush(stroke);
    case "watercolor":
      return watercolor(stroke);
    default:
      return [{ d: outlineToSvgPath(strokeOutline(stroke)), alpha: 1 }];
  }
}

const SOFT_STEPS = 14;

function airbrush({ points, size }: Stroke): StrokeLayer[] {
  const d = linePath(points);
  const layers: StrokeLayer[] = [];
  let before = 0; // opacidad acumulada por las capas de fuera
  for (let i = SOFT_STEPS; i >= 1; i--) {
    const wanted = 0.95 * (1 - ((i - 0.5) / SOFT_STEPS) ** 2) ** 2;
    // Lo que le falta a lo ya pintado para llegar a la opacidad de este anillo
    layers.push({ d, alpha: 1 - (1 - wanted) / (1 - before), lineWidth: (size * i) / SOFT_STEPS });
    before = wanted;
  }
  return layers;
}

function watercolor(stroke: Stroke): StrokeLayer[] {
  const { size } = stroke;
  return [
    { grow: 1.3, alpha: 0.14 },
    { grow: 1.08, alpha: 0.2 },
    { grow: 0.86, alpha: 0.2 },
    { grow: 0.6, alpha: 0.16 },
    { grow: 0.36, alpha: 0.12 },
  ].map(({ grow, alpha }, i) => {
    const wave = size * 0.1;
    const step = 6 / size;
    // Ondas distintas en cada capa. Dependen de la posición: siempre salen igual
    const outline = strokeOutline({ ...stroke, size: size * grow }).map(([x, y]) => [
      x + wave * Math.sin(y * step + i * 2.1) * Math.cos(x * step * 0.6 + i),
      y + wave * Math.sin(x * step + i * 1.7) * Math.cos(y * step * 0.6 + i),
    ]);
    return { d: outlineToSvgPath(outline), alpha };
  });
}

/** Línea suave que pasa entre los puntos */
function linePath(points: Point[]): string {
  const [first] = points;
  const parts = [`M ${first.x} ${first.y}`];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], next = points[i + 1];
    parts.push(`Q ${p.x} ${p.y} ${(p.x + next.x) / 2} ${(p.y + next.y) / 2}`);
  }
  const last = points[points.length - 1];
  parts.push(`L ${last.x} ${last.y}`); // un solo punto: largo 0 + punta redonda = un círculo
  return parts.join(" ");
}
