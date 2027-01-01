// Cómo es una pieza guardada, sobre el color de la hoja de donde salió.
import { useEffect, useRef } from "react";
import { clipToCanvas } from "@/drawing/clipboard";
import type { PieceMaterial } from "@/materials/types";
import { loadSceneAssets } from "@/project/paint-project";

/** Lado más largo al que se pinta, en px. Con más, al encogerla se pierden las líneas finas */
const SIDE = 160;

export function PiecePreview({ piece, className }: { piece: PieceMaterial; className: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { clip, background } = piece;

  useEffect(() => {
    let stopped = false;
    const paint = () => {
      const canvas = canvasRef.current;
      if (stopped || !canvas) return;
      try {
        const image = clipToCanvas(clip, SIDE);
        if (!image) return;
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext("2d")!.drawImage(image, 0, 0);
      } catch {
        // Dañada: se queda sin miniatura, pero la lista sigue funcionando
      }
    };
    loadSceneAssets(clip.kind === "scene" ? clip.elements : []).then(paint, paint);
    return () => {
      stopped = true;
    };
  }, [clip]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`object-contain bg-night ${clip.kind === "pixels" ? "pixelated" : ""} ${className}`}
      style={background === "transparent" ? undefined : { backgroundColor: background }}
    />
  );
}
