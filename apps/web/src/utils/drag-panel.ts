// Mover una ventana arrastrando su título. No se recuerda dónde se dejó: al
// volver a abrirla sale en su sitio de siempre.
import type { PointerEvent } from "react";

/** Clases del título, para que se note que se puede arrastrar */
export const dragHandleClass = "cursor-move touch-none select-none";

/** Vuelve a su sitio */
export const resetPanel = (panel: HTMLElement | null) => panel?.style.removeProperty("translate");

/**
 * onPointerDown del título. target = qué ventana mueve (un selector CSS).
 * El título no puede salir de la pantalla: si no, no se podría volver a coger.
 */
export function dragPanel(e: PointerEvent<HTMLElement>, target: string) {
  const handle = e.currentTarget;
  const panel = handle.closest<HTMLElement>(target);
  // Dentro del título puede haber botones (cerrar)
  if (!panel || e.button !== 0 || (e.target as Element).closest("button, input, a")) return;
  e.preventDefault();

  const [x = 0, y = 0] = panel.style.translate.split(" ").map(parseFloat).filter(Number.isFinite);
  const box = handle.getBoundingClientRect();
  const from = { x: e.clientX, y: e.clientY };
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

  const move = (event: globalThis.PointerEvent) => {
    const dx = clamp(event.clientX - from.x, -box.left, window.innerWidth - box.right);
    const dy = clamp(event.clientY - from.y, -box.top, window.innerHeight - box.bottom);
    panel.style.translate = `${x + dx}px ${y + dy}px`;
  };
  const end = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", end);
    handle.removeEventListener("pointercancel", end);
  };
  handle.setPointerCapture(e.pointerId); // seguir aunque el puntero vaya más rápido
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
}
