import { useEffect, useRef } from "react";
import { useColor } from "@/context/color-context";

export default function VectorialCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Color de la hoja elegido en Ajustes (Header). Al cambiarlo, React
  // vuelve a renderizar y el fondo cambia solo.
  const { colorPage } = useColor();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // con esto sacamos la relacion de pixeles de la pantalla
    const dpr = window.devicePixelRatio;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="vectorial-canvas"
      className="fixed inset-0 touch-none size-full"
      // Va como fondo CSS y no pintado con ctx.fillRect: así no se borra
      // con clearRect al repintar, y la goma deja ver la hoja.
      style={{ backgroundColor: colorPage }}
    ></canvas>
  );
}
