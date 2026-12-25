// El selector de color del dibujo: con algo elegido cambia el color de eso;
// si no, el color con el que se dibuja.
import { useSyncExternalStore } from "react";
import type { Editor, Objects, PixelObjects } from "@dottosora/tools";
import type { Project } from "@/project/types";
import ColorPicker from "./color-picker";

export default function DrawingColorPicker({
  project,
  editor,
  chosen,
  color,
  onChange,
}: {
  project: Project;
  editor: Editor;
  chosen: Objects | PixelObjects | null;
  /** Con el que se dibuja */
  color: string;
  onChange: (color: string) => void;
}) {
  const chosenColor = useSyncExternalStore(editor.subscribe, () => chosen?.color() ?? null);
  return (
    <ColorPicker
      project={project}
      color={chosenColor ?? color}
      onChange={(next) => (chosenColor && chosen ? chosen.setColor(next) : onChange(next))}
    />
  );
}
