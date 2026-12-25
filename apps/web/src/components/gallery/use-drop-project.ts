// Arrastrar un dibujo hasta una carpeta.
import { useState, type DragEvent } from "react";

const TYPE = "application/x-dottosora-project";

/** Lo que se arrastra */
export const dragProject = (id: string) => ({
  draggable: true,
  onDragStart: (e: DragEvent) => {
    e.dataTransfer.setData(TYPE, id);
    e.dataTransfer.effectAllowed = "move";
  },
});

/** Donde se suelta. over = hay un dibujo encima ahora mismo */
export function useDropProject(onDrop: (projectId: string) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    dropProps: {
      onDragOver: (e: DragEvent) => {
        if (!e.dataTransfer.types.includes(TYPE)) return;
        e.preventDefault(); // sin esto el navegador no deja soltar
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => {
        setOver(false);
        const id = e.dataTransfer.getData(TYPE);
        if (!id) return;
        e.preventDefault();
        onDrop(id);
      },
    },
  };
}
