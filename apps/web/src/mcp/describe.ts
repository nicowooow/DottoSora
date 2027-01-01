// Cómo se le cuenta a la IA el dibujo abierto.
import { sheetSize } from "@/project/sheet";
import { getApp, type getDrawing } from "./app";
import { round } from "./tool";

export type Drawing = Awaited<ReturnType<typeof getDrawing>>;

export function describe({ project, layers, editor }: Drawing) {
  const sheet = sheetSize(project);
  const { layers: all, activeId, background } = layers.state();
  const seen = editor.visible();
  return {
    id: project.id,
    name: project.name,
    mode: project.mode,
    unsaved: getApp().unsaved,
    // Las medidas del dibujo van en px; en Pixel Art, en celdas
    sheet: sheet
      ? { x: 0, y: 0, width: round(sheet.width), height: round(sheet.height) }
      : "infinita, sin bordes",
    visibleArea: {
      x: round(seen.x), y: round(seen.y), width: round(seen.width), height: round(seen.height),
    },
    background,
    layersFromBottomToTop: all.map(({ name, visible, locked, opacity, id }) => ({
      name, visible, locked, opacity, active: id === activeId,
    })),
  };
}
