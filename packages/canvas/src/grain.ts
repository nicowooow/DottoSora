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

/** amount: 0–1, cuánto se ven los huecos del papel */
export function grainPattern(color: Color, amount: number): CanvasPattern | null {
  const key = `${color}|${amount}`;
  const cached = patterns.get(key);
  if (cached !== undefined) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SIDE, SIDE);

  const image = ctx.getImageData(0, 0, SIDE, SIDE);
  const random = createRandom(7);
  for (let i = 3; i < image.data.length; i += 4) {
    // Al cuadrado: muchos puntos casi llenos y pocos huecos marcados
    image.data[i] *= 1 - amount * random() ** 2;
  }
  ctx.putImageData(image, 0, 0);

  const pattern = ctx.createPattern(canvas, "repeat");
  // El selector de color puede pedir cientos de colores: no se guardan todos
  if (patterns.size > 50) patterns.clear();
  patterns.set(key, pattern);
  return pattern;
}
