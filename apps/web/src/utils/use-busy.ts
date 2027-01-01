// Acciones que tardan: mientras una está en marcha, los demás clics no cuentan.
import { useRef, useState } from "react";

/** Espera a que el navegador pinte y atienda los clics pendientes */
export const painted = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve));
    setTimeout(resolve, 200); // con la ventana oculta no se pinta nada
  });

/**
 * const [busy, run] = useBusy();
 * <Action busy={busy} onClick={() => run(save)}>
 */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  // El estado llega con el siguiente render; esto, al momento
  const running = useRef(false);

  const run = async (action: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action();
      // Los clics hechos con la página atascada llegan ahora: tampoco cuentan
      await painted();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return [busy, run] as const;
}
