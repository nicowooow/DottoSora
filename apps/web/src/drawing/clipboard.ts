// Lo copiado. Vive fuera de los componentes: sirve para pegarlo en otro dibujo.
// Se guarda dos veces: aquí tal cual, para que al pegarlo siga siendo editable,
// y en el portapapeles del sistema como imagen, para pegarlo en otros programas.
import { drawPixels, drawScene, visibleBounds, type Clip } from "@dottosora/tools";

/** Algo del portapapeles del sistema que se puede pegar */
export type External = { kind: "image"; blob: Blob } | { kind: "text"; text: string };

/** Límite de los navegadores para el lado de un canvas, con margen */
const MAX_SIDE = 8192;

let clip: Clip | null = null;
/** Cómo quedó en el portapapeles del sistema */
let sent: { image: Thumb; text: string } | null = null;
/** Desde que se copió se ha podido copiar otra cosa fuera */
let mayBeOld = false;

export const getClip = () => clip;
export const forgetSystemCopy = () => {
  mayBeOld = true;
};

export function setClip(next: Clip) {
  clip = next;
  mayBeOld = false;
  sent = null;
  const canvas = clipToCanvas(next);
  if (!canvas) return;
  const text =
    next.kind === "scene" && next.elements.every((el) => el.type === "text")
      ? next.elements.map((el) => el.text).join("\n")
      : "";
  sent = { image: thumbOf(canvas, canvas.width, canvas.height), text };
  const png = new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
  const item = new ClipboardItem({
    "image/png": png,
    ...(text && { "text/plain": new Blob([text], { type: "text/plain" }) }),
  });
  // Si el navegador no deja, se puede seguir pegando dentro de DottoSora
  navigator.clipboard.write([item]).catch(() => {});
}

/** maxSide = lado más largo, en px. Las celdas salen siempre a una por px */
export function clipToCanvas(clip: Clip, maxSide = MAX_SIDE): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  if (clip.kind === "pixels") {
    const xs = clip.cells.map((c) => c.x), ys = clip.cells.map((c) => c.y);
    const min = (list: number[]) => list.reduce((a, b) => Math.min(a, b));
    const max = (list: number[]) => list.reduce((a, b) => Math.max(a, b));
    const origin = { x: min(xs), y: min(ys) };
    const width = max(xs) - origin.x + 1, height = max(ys) - origin.y + 1;
    canvas.width = width;
    canvas.height = height;
    ctx.translate(-origin.x, -origin.y);
    const pixels: (string | null)[] = Array(width * height).fill(null);
    for (const c of clip.cells) pixels[(c.y - origin.y) * width + c.x - origin.x] = c.color;
    drawPixels(ctx, { grid: { width, height, pixels }, origin });
    return canvas;
  }
  const area = visibleBounds(clip.elements);
  if (!area) return null;
  const margin = 1; // el borde suavizado
  const width = area.width + margin * 2, height = area.height + margin * 2;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  ctx.translate(margin - area.x, margin - area.y);
  drawScene(ctx, clip.elements);
  return canvas;
}

// ---------- Leer ----------

/** De un evento "paste". Hay que leerlo ya: después del evento se vacía */
export function readTransfer(data: DataTransfer): External | null {
  const blob = [...data.files].find((file) => file.type.startsWith("image/"));
  const text = data.getData("text/plain");
  // Excel y Word mandan también una foto de lo copiado: vale más el texto.
  // Al copiar un archivo, el texto es solo su nombre
  if (text.trim() && !(blob && text === blob.name)) return textContent(text);
  return blob ? { kind: "image", blob } : null;
}

/** Con el botón Pegar: el navegador pide permiso la primera vez */
export async function readSystem(): Promise<External | null> {
  if (clip && !mayBeOld) return null; // lo último es lo de aquí
  try {
    const items = await navigator.clipboard.read();
    for (const kind of ["text/plain", "image/"]) {
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith(kind));
        if (!type) continue;
        const blob = await item.getType(type);
        if (kind === "image/") return { kind: "image", blob };
        const text = await blob.text();
        if (text.trim()) return textContent(text);
      }
    }
  } catch {
    // Sin permiso: solo se puede pegar lo copiado aquí
  }
  return null;
}

function textContent(text: string): External {
  const clean = text.replace(/\r\n?/g, "\n");
  // Figma, Illustrator, Inkscape...: copian el dibujo como código SVG
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[^]*?-->\s*)?<svg[\s>]/.test(clean)) {
    return { kind: "image", blob: new Blob([clean], { type: "image/svg+xml" }) };
  }
  return { kind: "text", text: clean };
}

/** ¿Es lo que se copió aquí, y no otra cosa copiada después? */
export async function isOwnCopy(content: External): Promise<boolean> {
  if (!mayBeOld) return true;
  if (!sent) return false;
  if (content.kind === "text") return content.text === sent.text;
  try {
    const image = await createImageBitmap(content.blob);
    const other = thumbOf(image, image.width, image.height);
    const { width, height, data } = sent.image;
    // El sistema vuelve a codificar la imagen: puede variar un poco
    return (
      other.width === width && other.height === height &&
      other.data.every((n, i) => Math.abs(n - data[i]) < 12)
    );
  } catch {
    return false;
  }
}

type Thumb = { width: number; height: number; data: Uint8ClampedArray };

/** Tamaño y versión en pequeño, para comparar */
function thumbOf(image: CanvasImageSource, width: number, height: number): Thumb {
  const side = 24;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  // Sobre blanco: el color de lo transparente no significa nada
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, side, side);
  ctx.drawImage(image, 0, 0, side, side);
  return { width, height, data: ctx.getImageData(0, 0, side, side).data };
}
