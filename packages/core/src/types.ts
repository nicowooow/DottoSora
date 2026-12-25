// Tipos básicos que comparten los 3 motores (canvas, vector, pixel).

/** Un punto en el lienzo. `pressure` (0–1) viene de lápices/tabletas; el ratón no la tiene. */
export type Point = {
  x: number;
  y: number;
  pressure?: number;
};

/** Color en cualquier formato CSS: "#5fe6f0", "rgb(...)", "transparent"... */
export type Color = string;

export type Size = {
  width: number;
  height: number;
};

export type Rect = { x: number; y: number; width: number; height: number };
