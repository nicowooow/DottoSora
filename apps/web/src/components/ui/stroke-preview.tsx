// Trazo de muestra con los ajustes actuales de un pincel.
import { useEffect, useRef } from "react";
import { createSpeedPressure } from "@dottosora/canvas";
import { drawScene, strokeStyle, type ToolStyle } from "@dottosora/tools";
import { needsLightBackground } from "@components/inputs/color-picker/color";

const WIDTH = 440;
const HEIGHT = 110;
const MARGIN = 60;
const LOOPS = 4;

/** Bucles como de letra, con el tiempo de cada punto: igual que un gesto real */
const GESTURE = Array.from({ length: 140 }, (_, i) => {
  const t = i / 139;
  const angle = t * Math.PI * 2 * LOOPS;
  return {
    x: MARGIN + t * (WIDTH - MARGIN * 2) - Math.sin(angle) * 20,
    y: HEIGHT / 2 + Math.cos(angle) * 28,
    time: t * LOOPS * 420,
  };
});

function gesturePoints(calligraphy: number) {
  const [first] = GESTURE;
  const pressure = createSpeedPressure(first.x, first.y, first.time, calligraphy);
  return GESTURE.map(({ x, y, time }) => ({ x, y, pressure: pressure(x, y, time) }));
}

export default function StrokePreview({ style }: { style: ToolStyle }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawScene(ctx, [
      {
        id: "preview",
        type: "stroke",
        points: gesturePoints(style.calligraphy),
        ...strokeStyle(style),
      },
    ]);
  }, [style]);

  return (
    <canvas
      ref={canvasRef}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
      className={`w-full border-2 border-deep ${needsLightBackground(style.color) ? "bg-white" : "bg-[#1a1b1f]"}`}
    />
  );
}
