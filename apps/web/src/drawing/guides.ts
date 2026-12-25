// Cuadrícula y regla: ayudas que se pintan encima del dibujo, pero no son
// parte de él (no se exportan). Si están puestas se recuerda en cada dibujo.
import type { Rect, Size } from "@dottosora/core";
import type { View } from "@dottosora/tools";
import { toPx } from "@/project/presets";
import { sheetSize } from "@/project/sheet";
import type { GridKind, Project } from "@/project/types";

/** Ancho de la regla, en px de pantalla */
export const RULER_SIZE = 20;

/** Un gris medio se ve tanto sobre hojas claras como oscuras */
const GRID_COLOR = "rgb(128 145 170 / 0.35)";
const GRID_STRONG = "rgb(128 145 170 / 0.8)";
/** Separación mínima en pantalla: con menos, la cuadrícula taparía el dibujo */
const MIN_GRID_STEP = 8;
/** Separación mínima entre los números de la regla */
const MIN_LABEL_STEP = 60;

type Draw = (ctx: CanvasRenderingContext2D, view: View, size: Size) => void;
export type Guides = { grid: Draw; ruler: Draw };

/** ¿Se eligió cuadrícula al crear el dibujo? Entonces sale ya puesta */
export const startsWithGrid = (project: Project) =>
  (project.mode === "vectorial" && project.grid !== "none") ||
  (project.mode === "pixel-art" && project.tileSize !== null);

/** Todo lo que necesitan se decide al crear el dibujo: basta con hacerlas una vez */
export function createGuides(project: Project): Guides {
  const sheet = sheetSize(project);
  const { kind, spacing, strong } = gridOf(project);
  // Px del dibujo por unidad de la regla (cm, pulgadas...). En Pixel Art, celdas
  const unit =
    project.mode === "pixel-art" ? 1 : toPx(1, project.size.units, project.size.dpi);
  const wholeUnits = project.mode === "pixel-art" || project.size.units === "px";

  return {
    grid(ctx, view, size) {
      const screen = { x: 0, y: 0, ...size };
      const area = sheet
        ? intersect(screen, {
            x: view.x,
            y: view.y,
            width: sheet.width * view.scale,
            height: sheet.height * view.scale,
          })
        : screen;
      if (!area) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(area.x, area.y, area.width, area.height);
      ctx.clip();

      // De lejos se salta líneas: 1 de cada 2, de cada 4...
      let step = spacing * view.scale;
      while (step < MIN_GRID_STEP) step *= 2;
      ctx.strokeStyle = GRID_COLOR;
      ctx.lineWidth = 1;
      if (kind === "dots") drawDots(ctx, view, area, step);
      else if (kind === "isometric") drawIsometric(ctx, view, area, step);
      else drawLines(ctx, view, area, step);

      if (strong !== null && strong * view.scale >= MIN_GRID_STEP) {
        ctx.strokeStyle = GRID_STRONG;
        drawLines(ctx, view, area, strong * view.scale);
      }
      ctx.restore();
    },

    ruler(ctx, view, size) {
      const scale = unit * view.scale;
      const step = niceStep(MIN_LABEL_STEP / scale, wholeUnits);
      ctx.save();
      ctx.fillStyle = "#0b1630";
      ctx.fillRect(0, 0, size.width, RULER_SIZE);
      ctx.fillRect(0, 0, RULER_SIZE, size.height);
      ctx.font = "10px sans-serif";
      ctx.textBaseline = "top";
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#4a6a9c";
      ctx.fillStyle = "#bdf6fa";
      // La de la izquierda es la de arriba girada: su eje va hacia abajo
      drawRuler(ctx, view.x, size.width, scale, step, wholeUnits);
      ctx.transform(0, 1, 1, 0, 0, 0);
      drawRuler(ctx, view.y, size.height, scale, step, wholeUnits, true);
      ctx.restore();
      // La esquina, donde se cruzan las dos
      ctx.fillStyle = "#0b1630";
      ctx.fillRect(0, 0, RULER_SIZE, RULER_SIZE);
    },
  };
}

/** spacing y strong (líneas marcadas), en px del dibujo */
function gridOf(project: Project): {
  kind: Exclude<GridKind, "none">;
  spacing: number;
  strong: number | null;
} {
  // Pixel Art: una línea por celda y, si se eligieron, los tiles más marcados
  if (project.mode === "pixel-art") {
    return { kind: "lines", spacing: 1, strong: project.tileSize };
  }
  const { units, dpi } = project.size;
  if (project.mode === "vectorial" && project.grid !== "none" && project.gridSpacing > 0) {
    return { kind: project.grid, spacing: toPx(project.gridSpacing, units, dpi), strong: null };
  }
  const spacing = { px: 50, mm: 10, cm: 1, in: 1 }[units];
  return { kind: "lines", spacing: toPx(spacing, units, dpi), strong: null };
}

/** Lo que tienen en común dos rectángulos; null = nada */
function intersect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const width = Math.min(a.x + a.width, b.x + b.width) - x;
  const height = Math.min(a.y + a.height, b.y + b.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/** Posiciones origin + n × step entre from y to */
function positions(origin: number, step: number, from: number, to: number) {
  const first = Math.ceil((from - origin) / step);
  const count = Math.max(0, Math.floor((to - origin) / step) - first + 1);
  return Array.from({ length: count }, (_, i) => origin + (first + i) * step);
}

/** Medio px: una línea de 1 px queda nítida y no repartida entre dos */
const crisp = (n: number) => Math.round(n) + 0.5;

function drawLines(ctx: CanvasRenderingContext2D, view: View, area: Rect, step: number) {
  const right = area.x + area.width, bottom = area.y + area.height;
  ctx.beginPath();
  for (const x of positions(view.x, step, area.x, right)) {
    ctx.moveTo(crisp(x), area.y);
    ctx.lineTo(crisp(x), bottom);
  }
  for (const y of positions(view.y, step, area.y, bottom)) {
    ctx.moveTo(area.x, crisp(y));
    ctx.lineTo(right, crisp(y));
  }
  ctx.stroke();
}

/** Cada fila es una línea discontinua: mucho más rápido que punto a punto */
function drawDots(ctx: CanvasRenderingContext2D, view: View, area: Rect, step: number) {
  const right = area.x + area.width, bottom = area.y + area.height;
  const [left] = positions(view.x, step, area.x - step, right);
  ctx.strokeStyle = GRID_STRONG;
  ctx.lineWidth = 2;
  ctx.setLineDash([2, step - 2]);
  ctx.beginPath();
  for (const y of positions(view.y, step, area.y, bottom)) {
    ctx.moveTo(left - 1, y);
    ctx.lineTo(right, y);
  }
  ctx.stroke();
}

/** Verticales y diagonales a 30°. step = lado del cubo */
function drawIsometric(ctx: CanvasRenderingContext2D, view: View, area: Rect, step: number) {
  const right = area.x + area.width, bottom = area.y + area.height;
  ctx.beginPath();
  for (const x of positions(view.x, step * Math.cos(Math.PI / 6), area.x, right)) {
    ctx.moveTo(crisp(x), area.y);
    ctx.lineTo(crisp(x), bottom);
  }
  for (const slope of [Math.tan(Math.PI / 6), -Math.tan(Math.PI / 6)]) {
    // Cuánto baja la diagonal del origen en cada lado de la zona
    const a = slope * (area.x - view.x), b = slope * (right - view.x);
    for (const y of positions(view.y, step, area.y - Math.max(a, b), bottom - Math.min(a, b))) {
      ctx.moveTo(area.x, y + a);
      ctx.lineTo(right, y + b);
    }
  }
  ctx.stroke();
}

/** El primer número redondo (1, 2, 5, 10, 20, 50...) que llega al mínimo */
function niceStep(min: number, whole: boolean) {
  const power = 10 ** Math.floor(Math.log10(min));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= min * 0.999)!;
  return whole ? Math.max(1, step) : step;
}

/** scale = px de pantalla por unidad · mirrored = el lienzo está girado y reflejado */
function drawRuler(
  ctx: CanvasRenderingContext2D,
  origin: number,
  length: number,
  scale: number,
  step: number,
  whole: boolean,
  mirrored = false,
) {
  // Marcas pequeñas: 10 por número (o 5 u 2), sin partir píxeles
  const parts =
    [10, 5, 2].find((n) => (step * scale) / n >= 5 && (!whole || Number.isInteger(step / n))) ?? 1;
  ctx.beginPath();
  ctx.moveTo(0, RULER_SIZE - 0.5);
  ctx.lineTo(length, RULER_SIZE - 0.5);
  const small = step / parts;
  const first = Math.floor((RULER_SIZE - origin) / scale / step) * parts;
  const last = Math.ceil((length - origin) / scale / small);
  for (let i = first; i <= last; i++) {
    const at = crisp(origin + i * small * scale);
    const labelled = i % parts === 0;
    ctx.moveTo(at, labelled ? 0 : RULER_SIZE - 6);
    ctx.lineTo(at, RULER_SIZE);
    if (!labelled) continue;
    const label = String(Number((i * small).toFixed(4)));
    ctx.save();
    ctx.translate(at + 3, 3);
    if (mirrored) {
      // Se lee de abajo arriba, como en cualquier regla vertical
      ctx.translate(ctx.measureText(label).width, 0);
      ctx.scale(-1, 1);
    }
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
  ctx.stroke();
}
