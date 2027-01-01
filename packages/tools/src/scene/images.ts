// Imágenes pegadas en el dibujo. El elemento guarda la imagen como texto
// (data:image/...), así viaja con el dibujo. Pasarla a algo que se pueda pintar
// tarda un momento: aquí se guarda ya preparada y se avisa cuando llega.

const ready = new Map<string, CanvasImageSource>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

/** null = todavía se está preparando */
export function imageOf(src: string): CanvasImageSource | null {
  const image = ready.get(src);
  if (!image) void loadImage(src);
  return image ?? null;
}

/** Termina cuando se puede pintar. Una imagen rota no falla: se queda sin pintar */
export function loadImage(src: string): Promise<void> {
  if (ready.has(src)) return Promise.resolve();
  let promise = loading.get(src);
  if (!promise) {
    const image = new Image();
    image.src = src;
    promise = image.decode().then(
      () => {
        ready.set(src, image);
        notifyLoaded();
      },
      () => {},
    );
    loading.set(src, promise);
  }
  return promise;
}

/** Ya se tiene pintada: no hace falta esperar */
export const rememberImage = (src: string, image: CanvasImageSource) => ready.set(src, image);

/** Ha llegado algo que faltaba por pintar: una imagen, o MathJax (formula.ts) */
export const notifyLoaded = () => listeners.forEach((l) => l());

/** Avisa cada vez que llega una. Devuelve cómo dejar de escuchar */
export function onImageLoad(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
