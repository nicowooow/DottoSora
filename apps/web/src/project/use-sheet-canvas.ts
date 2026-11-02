import { useEffect, type RefObject } from "react";
import { drawSheet, fitSheet } from "./sheet";
import type { Project } from "./types";

/**
 * Prepara el <canvas>: tamaño según devicePixelRatio, se reajusta al
 * cambiar el tamaño de la ventana y pinta la hoja del proyecto.
 * Lo usan los 3 canvas (drawing, vectorial y pixel-art).
 */
export function useSheetCanvas(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  project: Project | null,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const render = () => {
      // con esto sacamos la relacion de pixeles de la pantalla
      const dpr = window.devicePixelRatio;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      // setTransform y no scale: scale se acumula si render se llama varias veces
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

      if (!project) return;
      const rect = fitSheet(canvas.clientWidth, canvas.clientHeight, project);
      if (rect) drawSheet(ctx, rect, project);
    };

    render();
    window.addEventListener("resize", render);
    return () => window.removeEventListener("resize", render);
  }, [canvasRef, project]);
}
