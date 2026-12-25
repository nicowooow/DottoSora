import { useEffect } from "react";

type EscapeOptions = {
  /** true = para un dialog abierto · false = para la página, sin ningún dialog encima */
  inDialog?: boolean;
  enabled?: boolean;
};

/** Lista de un <select> abierta. Los navegadores sin ":open" se quedan ellos la tecla */
const selectOpen = () =>
  CSS.supports("selector(:open)") && document.querySelector("select:open") !== null;

/** Ejecuta handler al pulsar Esc */
export const useEscape = (
  handler: (() => void) | undefined,
  { inDialog = false, enabled = true }: EscapeOptions = {},
) => {
  useEffect(() => {
    if (!enabled || !handler) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // defaultPrevented = otro ya usó este Esc: una pulsación, una sola acción
      if (e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
      if (!!document.querySelector("dialog[open]") !== inDialog) return;
      if (selectOpen()) return; // el navegador cierra solo la lista
      // También evita que el navegador cierre el <dialog> por su cuenta
      e.preventDefault();
      if (!e.repeat) handler(); // mantenida no retrocede varios pasos
    };
    // En window y no en el <dialog>: al cambiar de pantalla el botón pulsado
    // desaparece, el foco pasa a <body> y el <dialog> no recibiría la tecla
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handler, inDialog, enabled]);
};
