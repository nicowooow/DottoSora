// Tipos de un "proyecto" (un dibujo): su configuración inicial y lo que se guarda.
// Hay un tipo por modo; "mode" dice cuál es (unión discriminada):
//   if (project.mode === "pixel-art") → TypeScript ya sabe que tiene .palette

import type { Rect } from "@dottosora/core";
import type { PixelContent, PixelLayer, SceneElement, SceneLayer } from "@dottosora/tools";

export type Mode = "canvas" | "vectorial" | "pixel-art";

/** infinite = sin bordes, todo es hoja · normal = hoja en el centro (tipo ibis Paint) */
export type SheetKind = "infinite" | "normal";
export type Units = "px" | "mm" | "cm" | "in";
export type GridKind = "none" | "dots" | "lines" | "isometric";
export type ColorProfile = "srgb" | "display-p3";
export type PixelColorMode = "rgba" | "indexed" | "grayscale";
export type PaletteId = "free" | "dottosora" | "pico-8" | "game-boy" | "cga";

export type Sheet = {
  kind: SheetKind;
  /**
   * Infinito: color de todo el lienzo.
   * Normal: color de la hoja; lo de fuera es outside.
   * "transparent" solo en Pixel Art.
   */
  color: string;
  /** Lo de alrededor de la hoja. Para leerlo: outsideColor() */
  outside?: string;
};

/** Qué ayudas están puestas */
export type GuidesShown = { grid: boolean; ruler: boolean };

/** Tamaño de la hoja en Canvas y Vectorial (solo se usa con hoja normal) */
export type SheetSize = {
  width: number;
  height: number;
  units: Units;
  /** Píxeles por pulgada: solo cuenta si units es mm, cm o in */
  dpi: number;
};

type ProjectBase = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  sheet: Sheet;
  /** Sin valor = todavía no se han tocado */
  guides?: GuidesShown;
  /** La parte que se veía al dejarlo. Sin valor = la vista inicial */
  view?: Rect;
  /** Carpeta de la galería. Sin valor, o una que ya no existe = fuera de carpetas */
  folderId?: string | null;
  openedAt?: number;
  /** Está en la papelera desde ese momento */
  deletedAt?: number;
  /** En la app de escritorio: su updatedAt en la web cuando se trajo por última vez */
  webUpdatedAt?: number;
};

/** Carpeta de la galería. Cada modo tiene las suyas */
export type Folder = {
  id: string;
  mode: Mode;
  name: string;
  notes: string;
  /** Carpeta que la contiene; null = ninguna */
  parentId: string | null;
  createdAt: number;
};

export type CanvasProject = ProjectBase & {
  mode: "canvas";
  size: SheetSize;
  colorProfile: ColorProfile;
  /** Lo dibujado, de la capa de abajo a la de arriba. Sin valor = todavía nada */
  layers?: SceneLayer[];
  /** Lo dibujado antes de haber capas. Al cambiar algo pasa a layers */
  content?: SceneElement[];
};

export type VectorialProject = ProjectBase & {
  mode: "vectorial";
  /** units de aquí también son las del dibujo y la cuadrícula */
  size: SheetSize;
  grid: GridKind;
  /** Separación de la cuadrícula, en size.units */
  gridSpacing: number;
  /** Escala del dibujo, ej. "1:1", "1:100" */
  scale: string;
  layers?: SceneLayer[];
  content?: SceneElement[];
};

export type PixelArtProject = ProjectBase & {
  mode: "pixel-art";
  /** En píxeles del dibujo (celdas), no de pantalla */
  width: number;
  height: number;
  palette: PaletteId;
  colorMode: PixelColorMode;
  /** Tamaño de tile en px (8, 16, 32...) o null = sin cuadrícula de tiles */
  tileSize: number | null;
  /** null = imagen fija */
  animation: { frames: number; fps: number } | null;
  layers?: PixelLayer[];
  content?: PixelContent;
};

export type Project = CanvasProject | VectorialProject | PixelArtProject;
