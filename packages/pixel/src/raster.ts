// Qué celdas ocupa cada figura. No pintan: devuelven la lista de celdas.
export type Cell = { x: number; y: number };

/** Línea de celda a celda, sin huecos (algoritmo de Bresenham) */
export function lineCells(from: Cell, to: Cell): Cell[] {
  const cells: Cell[] = [];
  let { x, y } = from;
  const dx = Math.abs(to.x - x), dy = -Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1, sy = y < to.y ? 1 : -1;
  let error = dx + dy;
  for (;;) {
    cells.push({ x, y });
    if (x === to.x && y === to.y) return cells;
    const e2 = 2 * error;
    if (e2 >= dy) { error += dy; x += sx; }
    if (e2 <= dx) { error += dx; y += sy; }
  }
}

/** Contorno del rectángulo entre dos esquinas (incluidas) */
export function rectCells(a: Cell, b: Cell): Cell[] {
  return [
    ...lineCells(a, { x: b.x, y: a.y }),
    ...lineCells({ x: b.x, y: a.y }, b),
    ...lineCells(b, { x: a.x, y: b.y }),
    ...lineCells({ x: a.x, y: b.y }, a),
  ];
}

/** Contorno de la elipse que cabe justo entre dos esquinas (incluidas) */
export function ellipseCells(a: Cell, b: Cell): Cell[] {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
  if (rx === 0 || ry === 0) return lineCells({ x: x0, y: y0 }, { x: x1, y: y1 });

  // Se recorre por columnas Y por filas: así no quedan huecos ni en las
  // zonas planas ni en las verticales
  const cells: Cell[] = [];
  for (let x = x0; x <= x1; x++) {
    const h = ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
    // cy - (…): reflejar en vez de redondear dos veces la mantiene simétrica
    const top = Math.round(cy - h);
    cells.push({ x, y: top }, { x, y: y0 + y1 - top });
  }
  for (let y = y0; y <= y1; y++) {
    const w = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
    const left = Math.round(cx - w);
    cells.push({ x: left, y }, { x: x0 + x1 - left, y });
  }
  return cells;
}

/** Rellena un contorno: en cada fila, de la primera a la última celda */
export function solidCells(outline: Cell[]): Cell[] {
  const rows = new Map<number, [number, number]>();
  for (const { x, y } of outline) {
    const [min, max] = rows.get(y) ?? [x, x];
    rows.set(y, [Math.min(min, x), Math.max(max, x)]);
  }
  return [...rows].flatMap(([y, [min, max]]) =>
    Array.from({ length: max - min + 1 }, (_, i) => ({ x: min + i, y })),
  );
}

/** Engorda las celdas: cada una pasa a ser un cuadrado (o círculo) de size × size */
export function stampCells(cells: Cell[], size: number, round = false): Cell[] {
  if (size <= 1) return cells;
  const offset = Math.floor((size - 1) / 2);
  const center = (size - 1) / 2;
  // Algo menos que el radio: así 3 da una cruz y no un cuadrado
  const radius2 = (size / 2) ** 2 * 0.85;
  const out = new Map<string, Cell>(); // sin repetidas
  for (const c of cells) {
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        if (round && (dx - center) ** 2 + (dy - center) ** 2 > radius2) continue;
        const cell = { x: c.x + dx - offset, y: c.y + dy - offset };
        out.set(`${cell.x},${cell.y}`, cell);
      }
    }
  }
  return [...out.values()];
}
