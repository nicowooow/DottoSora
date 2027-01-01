// Exportar como PDF: una página del tamaño de cada dibujo, con él dentro como imagen
// sin pérdida. Un PDF así es tan sencillo que no hace falta ninguna librería.
import { allowedScale } from "./export-image";
import { loadProjectImages, paintProject, type Frame } from "./paint-project";
import type { Project } from "./types";

/** Un PDF mide en puntos: 72 por pulgada */
const POINTS = 72;
/** Los dibujos en px no tienen medida en papel: la de siempre en pantalla */
const SCREEN_DPI = 96;
/** Lo que admiten los lectores de PDF para el lado de una página, en puntos */
const MIN_PAGE = 3;
const MAX_PAGE = 14_400;

export type PdfPage = {
  project: Project;
  /** Píxeles por cada px del dibujo */
  scale: number;
  transparent: boolean;
  frame: Frame;
};

/** Una hoja pensada para imprimir ya trae muchos px por pulgada: no hace falta más */
export const pdfScale = (project: Project) =>
  project.mode === "pixel-art" ? 8 : dpiOf(project) >= 150 ? 1 : 2;

/** Una página por dibujo, en ese orden */
export async function exportPdf(pages: PdfPage[]): Promise<Blob> {
  const ready: Page[] = [];
  // De uno en uno: varios canvas grandes a la vez no caben en memoria
  for (const page of pages) ready.push(await makePage(page));
  return buildPdf(ready);
}

async function makePage({ project, ...options }: PdfPage): Promise<Page> {
  await loadProjectImages(project);
  const canvas = document.createElement("canvas");
  let real = 1;
  paintProject(canvas, project, (area) => (real = allowedScale(options.scale, area)), options);
  const { width, height } = canvas;

  // En Pixel Art una celda no mide nada: la página crece con el tamaño elegido.
  // En los demás es la del dibujo (un A4 sale A4), y el tamaño solo da nitidez
  const points = project.mode === "pixel-art" ? POINTS / SCREEN_DPI : POINTS / dpiOf(project) / real;
  const fit = Math.min(1, MAX_PAGE / (Math.max(width, height) * points));
  const side = (px: number) => Math.max(MIN_PAGE, px * points * fit).toFixed(3);

  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
  canvas.width = canvas.height = 0; // libera su memoria ya
  const { color, alpha } = split(data);
  return {
    page: { width: side(width), height: side(height) },
    image: { width, height },
    color: await deflate(color),
    alpha: alpha && (await deflate(alpha)),
  };
}

function dpiOf(project: Project) {
  if (project.mode === "pixel-art") return SCREEN_DPI;
  return project.sheet.kind !== "infinite" && project.size.units !== "px" ? project.size.dpi : SCREEN_DPI;
}

/** El PDF guarda la transparencia aparte. null = no hay nada transparente */
function split(rgba: Uint8ClampedArray) {
  const count = rgba.length / 4;
  const color = new Uint8Array(count * 3);
  const alpha = new Uint8Array(count);
  let solid = true;
  for (let i = 0; i < count; i++) {
    color[i * 3] = rgba[i * 4];
    color[i * 3 + 1] = rgba[i * 4 + 1];
    color[i * 3 + 2] = rgba[i * 4 + 2];
    alpha[i] = rgba[i * 4 + 3];
    if (alpha[i] < 255) solid = false;
  }
  return { color, alpha: solid ? null : alpha };
}

const deflate = async (bytes: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(
    await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer(),
  );

type Bytes = Uint8Array<ArrayBuffer>;

type Page = {
  /** En puntos */
  page: { width: string; height: string };
  image: { width: number; height: number };
  color: Bytes;
  alpha: Bytes | null;
};

function buildPdf(pages: Page[]): Blob {
  const parts: (string | Bytes)[] = [];
  let length = 0;
  const add = (part: string | Bytes) => {
    parts.push(part);
    length += part.length; // el texto es todo ASCII: una letra, un byte
  };
  /** Dónde empieza cada objeto: el PDF termina con esa lista */
  const starts: number[] = [];
  const object = (dictionary: string, stream?: string | Bytes) => {
    starts.push(length);
    add(`${starts.length} 0 obj\n`);
    if (stream === undefined) add(`<< ${dictionary} >>\n`);
    else {
      add(`<< ${dictionary} /Length ${stream.length} >>\nstream\n`);
      add(stream);
      add("\nendstream\n");
    }
    add("endobj\n");
  };

  add("%PDF-1.4\n");
  // Primero van estos dos, y luego 4 por página: ella, lo que pinta, el color y la transparencia
  const first = (page: number) => 3 + page * 4;
  object("/Type /Catalog /Pages 2 0 R");
  object(`/Type /Pages /Kids [${pages.map((_, i) => `${first(i)} 0 R`).join(" ")}] /Count ${pages.length}`);
  pages.forEach(({ page, image, color, alpha }, i) => {
    const id = first(i);
    const picture = `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /BitsPerComponent 8 /Filter /FlateDecode`;
    object(
      `/Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Contents ${id + 1} 0 R /Resources << /XObject << /Dibujo ${id + 2} 0 R >> >>`,
    );
    object("", `q ${page.width} 0 0 ${page.height} 0 0 cm /Dibujo Do Q`);
    object(`${picture} /ColorSpace /DeviceRGB${alpha ? ` /SMask ${id + 3} 0 R` : ""}`, color);
    if (alpha) object(`${picture} /ColorSpace /DeviceGray`, alpha);
    else object(""); // sin transparencia, vacío: así los números no cambian
  });

  const table = length;
  add(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n`);
  for (const start of starts) add(`${String(start).padStart(10, "0")} 00000 n \n`);
  add(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
