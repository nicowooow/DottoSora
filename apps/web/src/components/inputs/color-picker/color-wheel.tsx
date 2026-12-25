// ColorWheel.tsx
import { useState } from "react";
import { ArcSlider } from "./arc-slider";
import { hsl, hslToRgb, rgbToHsl, type HSL, type Mode } from "./color";
import { wedge } from "./geometry";

// Centro común fuera de la vista, a la izquierda, como en Concepts
const C = { cx: -120, cy: 320 };

// Modo paleta: anillos de cuñas, todas de un tamaño parecido
const RING = { r: 300, width: 30, gap: 5, start: -44, end: 44, side: 30 };

/** Coloca los colores en anillos desde el número firstRing */
function layoutWedges(colors: string[], firstRing: number) {
  let ring = firstRing;
  let angle = RING.start;
  const cells = colors.map((color) => {
    const radius = (n: number) => RING.r + n * (RING.width + RING.gap);
    // Cuanto más lejos del centro, menos grados ocupa el mismo ancho
    const degrees = (n: number) => ((RING.side + RING.gap) / radius(n)) * (180 / Math.PI);
    if (angle + degrees(ring) > RING.end) {
      ring++;
      angle = RING.start;
    }
    const r0 = radius(ring);
    const a0 = angle;
    angle += degrees(ring);
    const a1 = a0 + (RING.side / r0) * (180 / Math.PI);
    return { color, d: wedge(C.cx, C.cy, r0, r0 + RING.width, a0, a1) };
  });
  return { cells, nextRing: ring + 1 };
}

export function ColorWheel({
  value,
  onChange,
  palette,
  saved,
  onToggleSaved,
  color,
  onPick,
  onlyPalette = false,
  rotationText = 0,
}: {
  value: HSL;
  onChange: (c: HSL) => void;
  /** Colores "#rrggbb" del modo paleta */
  palette: string[];
  /** Colores guardados por el usuario: salen después de la paleta */
  saved: string[];
  onToggleSaved: () => void;
  /** Color actual, para marcarlo en la paleta */
  color: string;
  onPick: (color: string) => void;
  /** Pixel Art indexado: solo valen los de la paleta */
  onlyPalette?: boolean;
  rotationText?: number;
}) {
  const [mode, setMode] = useState<Mode>(onlyPalette ? "palette" : "hsl");
  const modes: Mode[] = onlyPalette ? ["palette"] : ["palette", "hsl", "rgb"];
  const { h, s, l } = value;
  const rgb = hslToRgb(value);
  const setRgb = (patch: Partial<typeof rgb>) =>
    onChange(rgbToHsl({ ...rgb, ...patch }, h));

  const own = layoutWedges(palette, 0);
  // Los guardados empiezan en su propio anillo
  const mine = layoutWedges(onlyPalette ? [] : saved, own.nextRing);

  return (
    <svg
      viewBox="0 0 440 640"
      className="h-[min(640px,100dvh)] w-auto select-none"
      style={{
        transform: `rotate(${rotationText}deg)`,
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

      {mode === "palette" &&
        [...own.cells, ...mine.cells].map(({ color: c, d }, i) => {
          const current = c.toLowerCase() === color.toLowerCase();
          return (
            <path
              key={i} // un color guardado puede estar también en la paleta
              d={d}
              fill={c}
              strokeWidth={current ? 3 : 1}
              className={`cursor-pointer pointer-events-auto ${current ? "stroke-accent" : "stroke-muted hover:stroke-primary"}`}
              onClick={() => onPick(c)}
            >
              <title>{c}</title>
            </path>
          );
        })}

      {/* Guardar el color actual (o quitarlo, si ya está guardado) */}
      {!onlyPalette && (
        <g
          onClick={onToggleSaved}
          className="cursor-pointer pointer-events-auto"
        >
          <rect
            x={35}
            y={180 + modes.length * 80}
            width={95}
            height={30}
            rx={4}
            className="fill-surface stroke-muted hover:stroke-primary"
          />
          <circle
            cx={51}
            cy={195 + modes.length * 80}
            r={8}
            fill={color}
            className="stroke-muted"
          />
          <text
            x={96}
            y={200 + modes.length * 80}
            textAnchor="middle"
            pointerEvents="none"
            className="fill-fg font-pixel text-[13px]"
          >
            {saved.includes(color.toLowerCase()) ? "QUITAR" : "GUARDAR"}
          </text>
        </g>
      )}

      {/* Selector de modo, en el hueco interior de los arcos */}
      {modes.map((m, i) => (
        <g
          key={m}
          onClick={() => setMode(m)}
          className="cursor-pointer pointer-events-auto"
        >
          <rect
            x={60}
            y={180 + i * 80}
            width={70}
            height={30}
            rx={4}
            className={`stroke-muted ${mode === m ? "fill-line" : "fill-surface"}`}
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
