// Quién pinta los canvas: la gráfica o el procesador. Vale para el del dibujo y
// para los auxiliares: si no coinciden, hay que copiar de uno a otro al mezclar.
export type Painter = "gpu" | "cpu";

let painter: Painter = "cpu";
const listeners = new Set<() => void>();

export const getPainter = () => painter;

/** Un canvas ya creado no cambia: quien los guarde tiene que hacer otros (onPainterChange) */
export function setPainter(next: Painter) {
  if (next === painter) return;
  painter = next;
  listeners.forEach((l) => l());
}

/** Devuelve cómo dejar de escuchar */
export function onPainterChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Para getContext("2d", ...). El navegador pinta con el procesador si se va a leer mucho */
export const canvasOptions = (): CanvasRenderingContext2DSettings => ({
  willReadFrequently: painter === "cpu",
});
