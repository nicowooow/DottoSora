// Exportar el dibujo como archivo. Las imágenes se pintan de nuevo a su tamaño
// real: no dependen del zoom ni de lo que se vea en pantalla.
import type { Rect } from "@dottosora/core";
import { sceneToSvg } from "@dottosora/tools";
import { toSceneDoc } from "@/drawing/project-doc";
import { frameArea, loadProjectImages, paintProject, type Frame } from "./paint-project";
import type { Project } from "./types";

export type ImageFormat = "png" | "jpeg" | "webp";

/** Límite de los navegadores para el lado de un canvas */
const MAX_SIDE = 16_384;

/** Nombre de archivo válido en Windows/Mac (quita / \ : * ? " < > | ,) */
export function fileName(name: string) {
  return name.replace(/[\\/:*?"<>|,]/g, "-").trim() || "dibujo";
}

/** La escala pedida, o la mayor que admite el navegador */
export const allowedScale = (scale: number, { width, height }: Rect) =>
  Math.min(scale, MAX_SIDE / Math.max(width, height));

export type ImageOptions = {
  format: ImageFormat;
  /** Cuántas veces su tamaño real */
  scale: number;
  /** Sin el color de la hoja. JPG no sabe: sale en blanco */
  transparent: boolean;
  /** Qué zona, y con cuánto margen */
  frame: Frame;
  /** 0–1, para JPG y WebP */
  quality: number;
};

export async function exportImage(project: Project, options: ImageOptions): Promise<Blob> {
  await loadProjectImages(project);
  const out = document.createElement("canvas");
  paintProject(out, project, (area) => allowedScale(options.scale, area), {
    transparent: options.transparent,
    frame: options.frame,
  });
  if (options.format === "jpeg") {
    const ctx = out.getContext("2d")!;
    ctx.globalCompositeOperation = "destination-over"; // por debajo de lo dibujado
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
  }

  const type = `image/${options.format}`;
  return new Promise((resolve, reject) =>
    out.toBlob(
      // Si el navegador no sabe hacer ese formato, devuelve un PNG
      (blob) => (blob?.type === type ? resolve(blob) : reject(new Error("toBlob"))),
      type,
      options.quality,
    ),
  );
}

export async function exportSvg(
  project: Exclude<Project, { mode: "pixel-art" }>,
  { transparent, frame }: Pick<ImageOptions, "transparent" | "frame">,
) {
  await loadProjectImages(project);
  const doc = toSceneDoc(project);
  const { inside, area } = frameArea(project, frame);
  return sceneToSvg(doc, area, transparent ? null : doc.background, inside);
}
