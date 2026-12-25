// Icono, nombre y atajo de cada herramienta. Lo que HACE cada una está en
// packages/tools; aquí solo cómo se ve en el menú y cuáles tiene cada modo.
// El atajo es el de fábrica: el que vale lo dice settings/shortcuts.ts.
import type { ItemsMenu } from "@components/types/items-menu";
import type { Mode } from "@/project/types";

export const TOOL_ITEMS = {
  select: { icon: "mouse-pointer-2", title: "Seleccionar", shortcut: "V" },
  lasso: { icon: "lasso", title: "Lazo", shortcut: "L" },
  hand: { icon: "hand", title: "Mano", shortcut: "H" },
  pencil: { icon: "pencil", title: "Lápiz", shortcut: "P" },
  pen: { icon: "pen", title: "Bolígrafo", shortcut: "N" },
  brush: { icon: "brush", title: "Pincel", shortcut: "B" },
  highlighter: { icon: "highlighter", title: "Resaltador", shortcut: "M" },
  eraser: { icon: "eraser", title: "Goma", shortcut: "E" },
  fill: { icon: "paint-bucket", title: "Relleno", shortcut: "G" },
  bezier: { icon: "pen-tool", title: "Pluma", shortcut: "Shift+P" },
  nodes: { icon: "spline", title: "Editar nodos", shortcut: "A" },
  eyedropper: { icon: "pipette", title: "Cuentagotas", shortcut: "I" },
  /** No dibuja: abre o cierra el selector de color */
  color: { icon: "palette", title: "Color", shortcut: "C" },
  line: { icon: "minus", title: "Línea", shortcut: "Shift+L" },
  rect: { icon: "square", title: "Rectángulo", shortcut: "R" },
  ellipse: { icon: "circle", title: "Elipse", shortcut: "O" },
  polygon: { icon: "star", title: "Polígono y estrella", shortcut: "U" },
  shade: { icon: "sun-moon", title: "Luces y sombras", shortcut: "U" },
  text: { icon: "type", title: "Texto", shortcut: "T" },
} satisfies Record<string, Omit<ItemsMenu, "tool">>;

export type ToolId = keyof typeof TOOL_ITEMS;

export const MODE_TOOLS: Record<Mode, ToolId[]> = {
  canvas: [
    "select", "lasso", "hand", "pencil", "pen", "brush", "highlighter", "eraser",
    "fill", "eyedropper", "color", "line", "rect", "ellipse", "text",
  ],
  vectorial: [
    "select", "lasso", "hand", "pencil", "pen", "brush", "highlighter", "eraser",
    "fill", "bezier", "nodes", "eyedropper", "color", "line", "rect", "ellipse", "polygon", "text",
  ],
  "pixel-art": [
    "select", "lasso", "hand", "pencil", "eraser", "shade", "fill", "eyedropper", "color",
    "line", "rect", "ellipse",
  ],
};
