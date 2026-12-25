// Trazo de muestra con los ajustes actuales de un pincel.
import { useEffect, useRef } from "react";
import { drawScene, type ToolStyle } from "@dottosora/tools";

const WIDTH = 440;
const HEIGHT = 110;
const MARGIN = 50;

/** Una onda, con los puntos más separados en el centro: como un gesto real */
const POINTS = Array.from({ length: 40 }, (_, i) => {
  const t = i / 39;
  const eased = t * t * (3 - 2 * t);
  return {
    x: MARGIN + eased * (WIDTH - MARGIN * 2),
    y: HEIGHT / 2 + Math.sin(eased * Math.PI * 2) * 22,
  };
});

export default function StrokePreview({ style }: { style: ToolStyle }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { color, size, opacity, thinning, smoothing, streamline } = style;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawScene(ctx, [
      {
        id: "preview",
        type: "stroke",
        points: POINTS,
        color,
        size,
        opacity,
        feel: { thinning, smoothing, streamline },
      },
    ]);
  }, [style]);

  return (
    <canvas
      ref={canvasRef}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
      className="w-full bg-[#1a1b1f] border-2 border-deep"
    />
  );
}
