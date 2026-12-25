// Miniatura de un dibujo guardado. Se pinta desde su contenido (no se guarda
// ninguna imagen), así que también vale para los dibujos de antes.
import { useEffect, useRef } from "react";
import { paintProject } from "@/project/paint-project";
import type { Project } from "@/project/types";

/** Tamaño máximo al que se pinta, en px: el doble de lo que ocupa, para que sea nítido */
const WIDTH = 192;
const HEIGHT = 128;

export default function ProjectPreview({ project }: { project: Project }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Solo al verse: en una lista larga no se pintan todos de golpe
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try {
        paintProject(canvas, project, ({ width, height }) => {
          const fit = Math.min(WIDTH / width, HEIGHT / height);
          // En Pixel Art, celdas enteras: a trozos saldrían rendijas entre ellas
          return project.mode === "pixel-art" ? Math.max(1, Math.floor(fit)) : Math.min(2, fit);
        });
      } catch {
        // Dibujo dañado: se queda sin miniatura, pero la lista sigue funcionando
      }
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [project]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="w-24 h-16 shrink-0 object-contain bg-night border-2 border-deep"
      // Infinito: no hay hoja, todo el recuadro es del color del lienzo
      style={
        project.sheet.kind === "infinite" && project.sheet.color !== "transparent"
          ? { backgroundColor: project.sheet.color }
          : undefined
      }
    />
  );
}
