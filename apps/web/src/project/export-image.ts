// Exportar el dibujo como PNG.
//   Hoja normal → se recorta SOLO la hoja y se escala a su tamaño real
//                 (ej. 1920×1080, o 32×32 en Pixel Art), sin lo de fuera.
//   Infinito    → se exporta lo que se ve en pantalla.
import { fitSheet, sheetSize } from "./sheet";
import type { Project } from "./types";

/** Nombre de archivo válido en Windows/Mac (quita / \ : * ? " < > | ,) */
export function fileName(project: Project) {
  return project.name.replace(/[\\/:*?"<>|,]/g, "-").trim() || "dibujo";
}

export function exportImage(
  project: Project,
  canvas: HTMLCanvasElement,
): Promise<Blob> {
  // El canvas mide en píxeles reales: (tamaño CSS) × devicePixelRatio
  const dpr = canvas.width / canvas.clientWidth;
  const out = document.createElement("canvas");
  const ctx = out.getContext("2d")!;

  const rect = fitSheet(canvas.clientWidth, canvas.clientHeight, project);
  const size = sheetSize(project);

  if (rect && size) {
    out.width = Math.round(size.width);
    out.height = Math.round(size.height);
    // En Pixel Art, sin suavizado: cada celda sigue siendo un píxel nítido
    ctx.imageSmoothingEnabled = project.mode !== "pixel-art";
    ctx.drawImage(
      canvas,
      rect.x * dpr, rect.y * dpr, rect.width * dpr, rect.height * dpr, // trozo de origen
      0, 0, out.width, out.height, // destino: toda la imagen
    );
  } else {
    out.width = canvas.width;
    out.height = canvas.height;
    // En infinito el fondo es CSS (no está en los píxeles del canvas): lo pintamos
    if (project.sheet.color !== "transparent") {
      ctx.fillStyle = project.sheet.color;
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.drawImage(canvas, 0, 0);
  }

  return new Promise((resolve, reject) =>
    out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}
