// Colores permitidos según el "Modo de color" de Pixel Art.
import { PALETTES } from "@/project/presets";
import type { Project } from "@/project/types";

const toRgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Colores para elegir. locked = solo se pueden usar esos */
export function projectPalette(project: Project) {
  if (project.mode !== "pixel-art" || project.palette === "free") {
    return { colors: PALETTES.dottosora.colors, locked: false };
  }
  return {
    colors: PALETTES[project.palette].colors,
    locked: project.colorMode === "indexed",
  };
}

/** Ajusta un color "#rrggbb" al más parecido que el proyecto permite */
export function allowedColor(project: Project, color: string): string {
  if (project.mode !== "pixel-art") return color;
  const [r, g, b] = toRgb(color);

  if (project.colorMode === "grayscale") {
    const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    return `#${gray.toString(16).padStart(2, "0").repeat(3)}`;
  }
  const { colors, locked } = projectPalette(project);
  if (!locked) return color;
  const far = (other: string) => {
    const [r2, g2, b2] = toRgb(other);
    return (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
  };
  return colors.reduce((best, c) => (far(c) < far(best) ? c : best));
}
