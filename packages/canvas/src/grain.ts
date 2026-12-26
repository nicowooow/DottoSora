// Textura de grafito: un color con pequeños huecos, como el lápiz sobre papel.
// Se usa como fillStyle. Va fija al dibujo: se mueve y crece con el zoom.
import type { Color } from "@dottosora/core";

/** Lado del mosaico que se repite, en px del dibujo */
const SIDE = 128;

const patterns = new Map<string, CanvasPattern | null>();

/** Siempre los mismos números "al azar": el dibujo se ve igual cada vez y al exportar */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/**
 * amount: 0–1, cuánto se ven los huecos del papel.
 * coarse = tiza: huecos más grandes y marcados.
 */
export function grainPattern(color: Color, amount: number, coarse = false): CanvasPattern | null {
  const key = `${color}|${amount}|${coarse}`;
  const cached = patterns.get(key);
  if (cached !== undefined) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  // En memoria normal y no en la gráfica: si la gráfica se reinicia, un patrón
  // guardado en ella queda roto y se pierde todo lo que se pinta después
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SIDE, SIDE);

  const image = ctx.getImageData(0, 0, SIDE, SIDE);
  const random = createRandom(7);
  // La tiza deja huecos de 2 × 2: se tira un número por cada bloque
  const block = coarse ? 2 : 1;
  const values = Array.from({ length: (SIDE / block) ** 2 }, random);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const value = values[Math.floor(y / block) * (SIDE / block) + Math.floor(x / block)];
      // Al cuadrado: muchos puntos casi llenos y pocos huecos marcados
      const gap = coarse ? (value > 0.62 ? 0.9 : value * 0.4) : value ** 2;
      image.data[(y * SIDE + x) * 4 + 3] *= 1 - amount * gap;
    }
  }
  ctx.putImageData(image, 0, 0);

  const pattern = ctx.createPattern(canvas, "repeat");
  // El selector de color puede pedir cientos de colores: no se guardan todos
  if (patterns.size > 50) patterns.clear();
  patterns.set(key, pattern);
  return pattern;
}
