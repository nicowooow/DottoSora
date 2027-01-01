// Material del usuario: pinceles, fuentes e imágenes que sube, y piezas que guarda de un dibujo.
import type { Clip } from "@dottosora/tools";
import type { Mode } from "@/project/types";

type Base = {
  id: string;
  name: string;
  /** Dónde sale. "all" = en los tres modos */
  mode: Mode | "all";
  createdAt: number;
};

export type BrushMaterial = Base & {
  kind: "brush";
  /** La punta: solo cuenta su transparencia */
  image: Blob;
  /** Separación entre estampas, en partes del grosor */
  spacing: number;
};
export type FontMaterial = Base & {
  kind: "font";
  /** Con este nombre la guardan los textos: no cambia al renombrar */
  family: string;
  /** null = instalada en el equipo, no hace falta el archivo */
  file: Blob | null;
};
export type ImageMaterial = Base & { kind: "image"; image: Blob };

/** Algo ya dibujado, para ponerlo en cualquier hoja. Dónde vale lo dice clip, no mode */
export type PieceMaterial = Base & {
  kind: "piece";
  clip: Clip;
  /** El color de la hoja de donde salió, para enseñarla sobre él */
  background: string;
};

export type Material = BrushMaterial | FontMaterial | ImageMaterial | PieceMaterial;
export type MaterialKind = Material["kind"];
