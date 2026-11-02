import { useRef } from "react";
import { useColor } from "@/context/color-context";
import { useProject } from "@/context/project-context";
import { canvasBackground } from "@/project/sheet";
import { useSheetCanvas } from "@/project/use-sheet-canvas";

export default function VectorialCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Color de Ajustes (Header): con hoja normal es lo de FUERA de la hoja
  const { colorPage } = useColor();
  // Proyecto creado/abierto en el StartDialog
  const { project } = useProject();

  // Tamaño según devicePixelRatio + reajuste al cambiar la ventana
  // + pintar la hoja centrada (ver src/project/use-sheet-canvas.ts)
  useSheetCanvas(canvasRef, project);

  return (
    <canvas
      ref={canvasRef}
      id="vectorial-canvas"
      className="fixed inset-0 touch-none size-full"
      // Infinito: el fondo es el color de la hoja · Normal: el color de Ajustes.
      // Va como fondo CSS y no pintado con ctx.fillRect: así no se borra
      // con clearRect al repintar, y la goma deja ver el fondo.
      style={{ backgroundColor: canvasBackground(project, colorPage) }}
    ></canvas>
  );
}
