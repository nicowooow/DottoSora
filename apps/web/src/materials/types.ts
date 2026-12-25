// Material que sube el usuario: pinceles, fuentes e imágenes.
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

export type Material = BrushMaterial | FontMaterial | ImageMaterial;
export type MaterialKind = Material["kind"];
