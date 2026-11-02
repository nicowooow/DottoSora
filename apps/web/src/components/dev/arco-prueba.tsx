import { useState } from "react";
import { ArcSlider } from "../inputs/color-picker/arc-slider";
import { ColorWheel } from "../inputs/color-picker/color-wheel";

export default function PruebaArco() {
  const [hue, setHue] = useState(0.5); // 0..1
  const rotate = 220;
  return (
    <>
      <svg
        viewBox="0 0 420 400"
        className="h-[400px] w-[400px] bg-trasnparent"
        style={{
          transform: `rotate(${rotate}deg)`,
        }}
      >
        <ArcSlider
          rotationText={rotate}
          cx={200}
          cy={200} // centro del círculo
          r={150} // radio
          start={-90}
          end={90} // de arriba (-90°) a abajo (90°) pasando por la derecha
          value={hue}
          colorAt={(t) => `hsl(${t * 360} 100% 50%)`}
          onChange={setHue}
          label={`${Math.round(hue * 360)}°`}
        />
      </svg>
    </>
  );
}
