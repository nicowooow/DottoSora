// Miniatura de un dibujo guardado, por donde se dejó. Se pinta desde su contenido (no se guarda
// ninguna imagen), así que también vale para los dibujos de antes.
import { useEffect, useRef } from "react";
import { loadProjectImages, paintLastView, paintProject } from "@/project/paint-project";
import type { Project } from "@/project/types";

/** Lado más largo al que se pinta, en px: el doble de lo que ocupa, para que sea nítido */
const SMALL = 192;
const LARGE = 480;

export default function ProjectPreview({
  project,
  large = false,
  className = "w-24 h-16",
}: {
  project: Project;
  large?: boolean;
  /** Tamaño en pantalla */
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let stopped = false;
    const paint = () => {
      if (stopped) return;
      try {
        if (paintLastView(canvas, project, large ? LARGE : SMALL)) return;
        paintProject(canvas, project, ({ width, height }) => {
          const fit = (large ? LARGE : SMALL) / Math.max(width, height);
          // En Pixel Art, celdas enteras: a trozos saldrían rendijas entre ellas
          return project.mode === "pixel-art" ? Math.max(1, Math.floor(fit)) : Math.min(2, fit);
        });
      } catch {
        // Dibujo dañado: se queda sin miniatura, pero la lista sigue funcionando
      }
    };
    // Solo al verse: en una lista larga no se pintan todos de golpe
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadProjectImages(project).then(paint, () => {});
    });
    observer.observe(canvas);
    return () => {
      stopped = true;
      observer.disconnect();
    };
  }, [project, large]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`${className} shrink-0 object-contain bg-night border-2 border-deep`}
      // Infinito: no hay hoja, todo el recuadro es del color del lienzo
      style={
        project.sheet.kind === "infinite" && project.sheet.color !== "transparent"
          ? { backgroundColor: project.sheet.color }
          : undefined
      }
    />
  );
}
