// Tamaño de un panel que se puede estirar. Se recuerda en el navegador.
import { useState } from "react";
import { readLocalStorage, saveLocalStorage } from "@utils/local-storage";

/** En px. height null = el que necesite lo de dentro */
export type PanelSize = { width: number; height: number | null };
export type PanelLimits = { minWidth: number; maxWidth: number; minHeight: number };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

const load = (key: string): Partial<PanelSize> => {
  try {
    return JSON.parse(readLocalStorage(key) ?? "null") ?? {};
  } catch {
    return {}; // JSON roto o localStorage bloqueado
  }
};

export function usePanelSize(key: string, initial: PanelSize, limits: PanelLimits) {
  // El alto máximo no se limita aquí: depende de la ventana, y lo pone el CSS
  const fit = ({ width, height }: PanelSize): PanelSize => ({
    width: clamp(width, limits.minWidth, limits.maxWidth),
    height: height === null ? null : Math.max(limits.minHeight, Math.round(height)),
  });
  const [size, setSize] = useState(() => fit({ ...initial, ...load(key) }));

  const resize = (change: Partial<PanelSize>) => {
    const next = fit({ ...size, ...change });
    setSize(next);
    try {
      saveLocalStorage(key, JSON.stringify(next));
    } catch {
      // localStorage bloqueado: vale hasta recargar
    }
  };
  /** Vuelve al tamaño normal, solo en esas direcciones */
  const reset = (sides: (keyof PanelSize)[]) =>
    resize(Object.fromEntries(sides.map((side) => [side, initial[side]])));

  return { size, resize, reset };
}

export type PanelSizeControls = ReturnType<typeof usePanelSize>;
