import { cursorCss } from "@/drawing/cursors";
import type { PointerEvent } from "react";
import { point } from "./geometry";

export type Props = {
  cx: number; // centro comun de los arcos en x
  cy: number; // centro común de los arcos en y
  r: number; // radio de este arco
  start: number; // ángulo de inicio
  end: number; // ángulo de fin  (0 = derecha, sentido horario)
  value: number; // 0..1 (valor actual)
  colorAt: (t: number) => string;
  onChange: (t: number) => void;
  label: string; // texto de la etiqueta: "260°", "58%"...
  width?: number; // grosor del trazo
  rotationText?: number; // grados que está rotado el SVG entero (la etiqueta lo anula)
};

export const ArcSlider = ({
  cx,
  cy,
  r,
  start,
  end,
  value,
  colorAt,
  onChange,
  label,
  width = 10,
  rotationText = 0,
}: Props) => {
  // tramos de color que tomará
  const trackColor = 64;

  // definimos la dirección a la que va el arco
  const direction = end > start ? 1 : -1;

  // dirección en la que se dibuja el arco
  const sweep = direction > 0 ? 1 : 0;

  // 1 si el arco mide más de 180°: SVG necesita saberlo para elegir
  // entre el camino largo y el corto entre los dos puntos
  const large = Math.abs(end - start) > 180 ? 1 : 0;

  //
  const arc = (angle0: number, angle1: number) => {
    // sacamos la posicion del las pocisiones repectivas para armar el arco
    const [x0, y0] = point(cx, cy, r, angle0);
    const [x1, y1] = point(cx, cy, r, angle1);

    // M (Move to): Mueve el lápiz virtual al punto inicial (x0, y0).
    // A (Arc): Dibuja un arco elíptico con radio r, banderas de gran arco y dirección, hasta terminar en (x1, y1).
    return `M${x0} ${y0} A${r} ${r} 0 ${Math.abs(angle1 - angle0) > 180 ? 1 : 0} ${sweep} ${x1} ${y1}`;
  };

  // Convierte la posición del puntero en un valor 0..1 sobre el arco
  const pick = (e: PointerEvent<SVGPathElement>) => {
    // sacamos el pripio svg que va a tomar para realizar la acción
    const svg = e.currentTarget.ownerSVGElement!;

    // sacamos las cordenadas de la pantalla en puntos para que el svg las tome como referencia de uso
    const virtualPoint = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg
        .getScreenCTM()! // convierte esas coordenadas de pantalla al sistema de coordenadas local del SVG
        .inverse(), // Invierte esa matriz. En lugar de ir de "SVG a Pantalla", ahora va de "Pantalla a SVG"f
    );

    // Calcular el ángulo del puntero respecto al centro del arco:
    let anglePointer =
      (Math.atan2(virtualPoint.y - cy, virtualPoint.x - cx) * 180) / Math.PI;

    // identificar angulos
    const lo = Math.min(start, end); // angulo menor
    const hi = Math.max(start, end); // angulo mayor

    // Normalizamos el ángulo del puntero al rango [lo, lo + 360),
    // sumando o restando vueltas completas hasta que caiga ahí
    while (anglePointer < lo) anglePointer += 360;
    while (anglePointer > lo + 360) anglePointer -= 360;

    // si el angulo del puntero es mayor al angulo maximo
    if (anglePointer > hi)
      anglePointer = anglePointer - hi < lo + 360 - anglePointer ? hi : lo; // fuera del arco: al extremo más cercano

    // Calcula el porcentaje de avance restando el ángulo inicial (start) y dividiéndolo entre el total del recorrido (end - start).
    // y no deja que se sango del rango de 0 a 1
    onChange(Math.min(1, Math.max(0, (anglePointer - start) / (end - start))));
  };

  const angle = start + (end - start) * value; // angulo actual del valor tomado
  const [tx, ty] = point(cx, cy, r, angle); // posición del tirador
  const [bx, by] = point(cx, cy, r + width + 22, angle); // etiqueta hacia fuera
  const [sx, sy] = point(cx, cy, r, start); // punto inicial del arco
  const [ex, ey] = point(cx, cy, r, end); // punto final del arco

  return (
    <g>
      {/* Borde fino: sin él, los extremos blanco y negro se pierden en el fondo */}
      <path
        d={arc(start, end)}
        strokeWidth={width + 3}
        strokeLinecap="round"
        fill="none"
        className="stroke-muted"
      />
      {/* Degradado a lo largo del arco: muchos tramos pequeños, cada uno con su color */}
      {Array.from({ length: trackColor }, (_, i) => {
        const a0 = start + ((end - start) * i) / trackColor;
        const a1 =
          start + ((end - start) * (i + 1)) / trackColor + direction * 0.5; // solapa medio grado para que no se vean cortes
        return (
          <path
            key={i}
            d={arc(a0, a1)}
            stroke={colorAt((i + 0.5) / trackColor)}
            strokeWidth={width}
            fill="none"
          />
        );
      })}
      {/* Puntas redondeadas */}
      <circle cx={sx} cy={sy} r={width / 2} fill={colorAt(0)} />
      <circle cx={ex} cy={ey} r={width / 2} fill={colorAt(1)} />

      {/* Zona táctil invisible y más gruesa que el arco */}
      <path
        d={`M${sx} ${sy} A${r} ${r} 0 ${large} ${sweep} ${ex} ${ey}`}
        stroke="transparent"
        strokeWidth={width + 24}
        fill="none"
        style={{ cursor: cursorCss("pointer"), touchAction: "none", pointerEvents: "auto" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => e.buttons && pick(e)}
      />

      {/* Tirador */}
      <circle
        cx={tx}
        cy={ty}
        r={width * 0.9 + 2}
        className="fill-muted"
        pointerEvents="none"
      />
      <circle
        cx={tx}
        cy={ty}
        r={width * 0.9}
        fill={colorAt(value)}
        stroke="white"
        strokeWidth={2}
        pointerEvents="none"
      />

      {/* Etiqueta tipo Concepts: gira al revés que el SVG, sobre su propio
          centro (bx, by), para quedar siempre horizontal */}
      <g
        pointerEvents="none"
        transform={`rotate(${-rotationText} ${bx} ${by})`}
      >
        <rect
          x={bx - 22}
          y={by - 13}
          width={44}
          height={26}
          rx={4}
          className="fill-surface stroke-line"
        />
        <text
          x={bx}
          y={by + 4}
          textAnchor="middle"
          className="fill-fg text-[12px] font-mono"
        >
          {label}
        </text>
      </g>
    </g>
  );
};
