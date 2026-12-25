// Bordes para estirar un panel pegado abajo a la derecha, como las secciones de
// VS Code: el de arriba cambia el alto, el izquierdo el ancho y la esquina los dos.
// Va dentro del panel, que tiene que ser "relative".
import type { KeyboardEvent, PointerEvent } from "react";
import type { PanelSize, PanelSizeControls } from "@utils/use-panel-size";

/** Px por pulsación de flecha */
const KEY_STEP = 16;

const EDGES: { sides: (keyof PanelSize)[]; label: string; className: string }[] = [
  {
    sides: ["height"],
    label: "Cambiar el alto",
    className: "-top-1 inset-x-0 h-2 cursor-ns-resize",
  },
  {
    sides: ["width"],
    label: "Cambiar el ancho",
    className: "-left-1 inset-y-0 w-2 cursor-ew-resize",
  },
  {
    sides: ["width", "height"],
    label: "Cambiar el tamaño",
    className: "-top-1 -left-1 size-4 cursor-nwse-resize",
  },
];

export default function ResizeEdges({ resize, reset }: PanelSizeControls) {
  /** El panel, tal como se ve ahora */
  const boxOf = (edge: Element) => edge.parentElement!.getBoundingClientRect();

  const drag = (sides: (keyof PanelSize)[]) => (e: PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { right, bottom } = boxOf(e.currentTarget);
    // Más alto que el hueco no se vería, y luego costaría volver a encogerlo
    const room = e.currentTarget.parentElement!.parentElement!.clientHeight;
    resize({
      ...(sides.includes("width") && { width: right - e.clientX }),
      ...(sides.includes("height") && { height: Math.min(room, bottom - e.clientY) }),
    });
  };

  const press = (sides: (keyof PanelSize)[]) => (e: KeyboardEvent) => {
    const { width, height } = boxOf(e.currentTarget);
    const change = {
      ArrowUp: { height: height + KEY_STEP },
      ArrowDown: { height: height - KEY_STEP },
      ArrowLeft: { width: width + KEY_STEP },
      ArrowRight: { width: width - KEY_STEP },
    }[e.key];
    if (!change || !sides.some((side) => side in change)) return;
    e.preventDefault();
    e.stopPropagation(); // que no mueva también lo seleccionado
    resize(change);
  };

  return EDGES.map(({ sides, label, className }) => (
    <div
      key={label}
      role="separator"
      // La esquina repite los otros dos: con el teclado sobra
      tabIndex={sides.length === 1 ? 0 : -1}
      aria-orientation={sides[0] === "height" ? "horizontal" : "vertical"}
      aria-label={label}
      title={`${label} (doble clic: el normal)`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault(); // que no seleccione texto al arrastrar
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={drag(sides)}
      onDoubleClick={() => reset(sides)}
      onKeyDown={press(sides)}
      className={`absolute touch-none outline-none hover:bg-glow/60 active:bg-glow focus-visible:bg-glow ${className}`}
    />
  ));
}
