// ColorWheel.tsx
import { useState } from "react";
import { ArcSlider } from "./arc-slider";
import { hsl, hslToRgb, rgbToHsl, type HSL, type Mode } from "./color";

// Centro común fuera de la vista, a la izquierda, como en Concepts
const C = { cx: -120, cy: 320 };

export function ColorWheel({
  value,
  onChange,
  rotationText = 0,
}: {
  value: HSL;
  onChange: (c: HSL) => void;
  rotationText?: number;
}) {
  const [mode, setMode] = useState<Mode>("hsl");
  const { h, s, l } = value;
  const rgb = hslToRgb(value);
  const setRgb = (patch: Partial<typeof rgb>) =>
    onChange(rgbToHsl({ ...rgb, ...patch }, h));

  const [rotate, seRotate] = useState<number>(rotationText);
  return (
    <svg
      viewBox="0 0 440 640"
      className="h-[640px] w-[440px] select-none"
      style={{
        transform: `rotate(${rotate}deg)`,
      }}
    >
      {mode === "hsl" && (
        <>
          <ArcSlider
            rotationText={rotationText}
            {...C}
            r={330}
            start={-62}
            end={62}
            value={h / 360}
            colorAt={(t) => hsl(t * 360, 100, 50)}
            onChange={(t) => onChange({ ...value, h: t * 360 })}
            label={`${Math.round(h)}°`}
          />
          <ArcSlider
            rotationText={rotationText}
            {...C}
            r={420}
            start={-40}
            end={-12}
            value={s / 100}
            colorAt={(t) => hsl(h, t * 100, l)}
            onChange={(t) => onChange({ ...value, s: t * 100 })}
            label={`${Math.round(s)}%`}
          />
          <ArcSlider
            rotationText={rotationText}
            {...C}
            r={420}
            start={12}
            end={42}
            value={l / 100}
            colorAt={(t) => hsl(h, s, t * 100)}
            onChange={(t) => onChange({ ...value, l: t * 100 })}
            label={`${Math.round(l)}%`}
          />
        </>
      )}

      {mode === "rgb" && (
        <>
          <ArcSlider
            rotationText={rotationText}
            {...C}
            r={380}
            start={-40}
            end={-14}
            value={rgb.b / 255}
            colorAt={(t) => `rgb(${rgb.r} ${rgb.g} ${t * 255})`}
            onChange={(t) => setRgb({ b: Math.round(t * 255) })}
            label={`${rgb.b}`}
          />
          <ArcSlider
            rotationText={rotationText}
            {...C}
            r={380}
            start={-8}
            end={18}
            value={rgb.g / 255}
            colorAt={(t) => `rgb(${rgb.r} ${t * 255} ${rgb.b})`}
            onChange={(t) => setRgb({ g: Math.round(t * 255) })}
            label={`${rgb.g}`}
          />
          <ArcSlider
            rotationText={rotationText}
            {...C}
            r={380}
            start={24}
            end={50}
            value={rgb.r / 255}
            colorAt={(t) => `rgb(${t * 255} ${rgb.g} ${rgb.b})`}
            onChange={(t) => setRgb({ r: Math.round(t * 255) })}
            label={`${rgb.r}`}
          />
        </>
      )}

      {/* Selector de modo, en el hueco interior de los arcos */}
      {(["palette", "hsl", "rgb"] as Mode[]).map((m, i) => (
        <g key={m} onClick={() => setMode(m)} className="cursor-pointer">
          <rect
            x={60}
            y={180 + i * 80}
            width={70}
            height={30}
            rx={4}
            className={mode === m ? "fill-line" : "fill-transparent"}
          />
          <text
            x={95}
            y={200 + i * 80}
            textAnchor="middle"
            className={`fill-muted font-pixel text-[13px] `}
          >
            {m === "palette" ? "PALETA" : m.toUpperCase()}
          </text>
        </g>
      ))}
    </svg>
  );
}
