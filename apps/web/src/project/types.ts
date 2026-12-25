// Tipos de un "proyecto" (un dibujo): su configuración inicial y lo que se guarda.
// Hay un tipo por modo; "mode" dice cuál es (unión discriminada):
//   if (project.mode === "pixel-art") → TypeScript ya sabe que tiene .palette

import type { Cell, PixelGrid } from "@dottosora/pixel";
import type { SceneElement } from "@dottosora/tools";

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
   * Infinito: color de todo el lienzo (luego se cambia con el bote de pintura).
   * Normal: color de la hoja; lo de fuera usa el color de Ajustes (colorPage).
   * "transparent" solo en Pixel Art.
   */
  color: string;
};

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
};

export type CanvasProject = ProjectBase & {
  mode: "canvas";
  size: SheetSize;
  colorProfile: ColorProfile;
  /** Lo dibujado. Sin valor = todavía nada */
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
  /** origin = celda del dibujo donde empieza la cuadrícula (lienzo infinito) */
  content?: { grid: PixelGrid; origin: Cell };
};

export type Project = CanvasProject | VectorialProject | PixelArtProject;
