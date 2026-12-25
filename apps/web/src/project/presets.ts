// Valores por defecto, plantillas, paletas y conversión de unidades.
import type { Mode, PaletteId, Project, Units } from "./types";

export const MODE_LABELS: Record<Mode, string> = {
  canvas: "Canvas",
  vectorial: "Vectorial",
  "pixel-art": "Pixel Art",
};

/** "abism" del ColorContext */
export const DEFAULT_SHEET_COLOR = "#050B1A";
/** "coal": lo de alrededor de la hoja */
export const DEFAULT_OUTSIDE_COLOR = "#1A1B1F";

const SHEET_COLORS = { color: DEFAULT_SHEET_COLOR, outside: DEFAULT_OUTSIDE_COLOR };

export type SizeTemplate = { name: string; width: number; height: number };

/** Plantillas de Canvas y Vectorial (en px) */
export const CANVAS_TEMPLATES: SizeTemplate[] = [
  { name: "Cuadrado", width: 2048, height: 2048 },
  { name: "HD", width: 1920, height: 1080 },
  { name: "4K", width: 3840, height: 2160 },
  { name: "A4 300 DPI", width: 2480, height: 3508 },
  { name: "A3 300 DPI", width: 3508, height: 4961 },
  { name: "Post de Instagram", width: 1080, height: 1350 },
  { name: "Fondo de móvil", width: 1080, height: 2400 },
];

/** Plantillas de Pixel Art (en píxeles del dibujo) */
export const PIXEL_TEMPLATES: SizeTemplate[] = [
  ...[16, 32, 48, 64, 128, 256].map((n) => ({
    name: `${n}×${n}`,
    width: n,
    height: n,
  })),
  { name: "64×96 personaje", width: 64, height: 96 },
];

export const PALETTES: Record<PaletteId, { name: string; colors: string[] }> = {
  free: { name: "Libre (cualquier color)", colors: [] },
  dottosora: {
    name: "DottoSora",
    colors: [
      "#050B1A", "#0B1630", "#12244A", "#1B3A6B", "#1F5C8F", "#1E86A8",
      "#2BC4D9", "#5FE6F0", "#BDF6FA", "#EAFDFF", "#FFB547", "#FF5D73", "#4ADE9C",
    ],
  },
  "pico-8": {
    name: "PICO-8 (16)",
    colors: [
      "#000000", "#1D2B53", "#7E2553", "#008751", "#AB5236", "#5F574F",
      "#C2C3C7", "#FFF1E8", "#FF004D", "#FFA300", "#FFEC27", "#00E436",
      "#29ADFF", "#83769C", "#FF77A8", "#FFCCAA",
    ],
  },
  "game-boy": {
    name: "Game Boy (4)",
    colors: ["#0F380F", "#306230", "#8BAC0F", "#9BBC0F"],
  },
  cga: {
    name: "CGA (16)",
    colors: [
      "#000000", "#0000AA", "#00AA00", "#00AAAA", "#AA0000", "#AA00AA",
      "#AA5500", "#AAAAAA", "#555555", "#5555FF", "#55FF55", "#55FFFF",
      "#FF5555", "#FF55FF", "#FFFF55", "#FFFFFF",
    ],
  },
};

export const UNIT_LABELS: Record<Units, string> = {
  px: "px",
  mm: "mm",
  cm: "cm",
  in: "pulgadas",
};

/** Convierte una medida a píxeles. 1 in = 25.4 mm = 2.54 cm */
export function toPx(value: number, units: Units, dpi: number): number {
  if (units === "in") return value * dpi;
  if (units === "mm") return (value / 25.4) * dpi;
  if (units === "cm") return (value / 2.54) * dpi;
  return value;
}

/** Cambia de unidad manteniendo el tamaño real (px redondeado, el resto a 2 decimales) */
export function convertUnits(value: number, from: Units, to: Units, dpi: number) {
  const px = toPx(value, from, dpi);
  const result = px / toPx(1, to, dpi);
  return to === "px" ? Math.round(result) : Math.round(result * 100) / 100;
}

/** Tamaño para mostrar: "32 × 32", "210 × 297 mm" o "Infinito" */
export function sizeLabel(project: Project) {
  if (project.sheet.kind === "infinite") return "Infinito";
  if (project.mode === "pixel-art") return `${project.width} × ${project.height}`;
  // isProject no comprueba size: un .json incompleto no debe romper la lista
  if (!project.size) return "";
  const { width, height, units } = project.size;
  return `${width} × ${height}${units === "px" ? "" : ` ${UNIT_LABELS[units]}`}`;
}

export const DEFAULT_NAME = "Sin título";

/** Fecha corta para el nombre: "2/11/26, 14:12" */
export function formatDate(time: number) {
  return new Date(time).toLocaleString("es", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

/**
 * Nombre final del proyecto: lo que escribió el usuario + la fecha.
 * Si lo dejó vacío, se usa "Sin título".
 */
export function projectName(name: string, time: number) {
  return `${name.trim() || DEFAULT_NAME} ${formatDate(time)}`;
}

/**
 * Proyecto nuevo con los valores por defecto de cada modo.
 * El name es solo el que escribe el usuario: la fecha se añade al crear (projectName).
 */
export function createProject(mode: Mode): Project {
  const now = Date.now();
  const base = {
    id: crypto.randomUUID(),
    name: DEFAULT_NAME,
    createdAt: now,
    updatedAt: now,
  };

  switch (mode) {
    case "canvas":
      return {
        ...base,
        mode,
        sheet: { kind: "normal", ...SHEET_COLORS },
        size: { width: 1920, height: 1080, units: "px", dpi: 300 },
        colorProfile: "srgb",
      };
    case "vectorial":
      return {
        ...base,
        mode,
        sheet: { kind: "infinite", ...SHEET_COLORS },
        size: { width: 1920, height: 1080, units: "px", dpi: 300 },
        grid: "lines",
        gridSpacing: 16,
        scale: "1:1",
      };
    case "pixel-art":
      return {
        ...base,
        mode,
        sheet: { kind: "normal", ...SHEET_COLORS },
        width: 32,
        height: 32,
        palette: "free",
        colorMode: "rgba",
        tileSize: null,
        animation: null,
      };
  }
}

/** Comprobación básica de un JSON abierto desde el equipo */
export function isProject(value: unknown): value is Project {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    (p.mode === "canvas" || p.mode === "vectorial" || p.mode === "pixel-art") &&
    typeof p.sheet === "object" &&
    p.sheet !== null
  );
}
