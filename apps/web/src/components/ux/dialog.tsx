import { useEffect, useRef, type ReactNode } from "react";
import "@styles/dialog.css";
import { dragHandleClass, dragPanel, resetPanel } from "@utils/drag-panel";
import { useEscape } from "@utils/use-escape";
type DialogProps = {
  /** Si está abierto o no. Lo controla el padre con un useState */
  open: boolean;
  /** Se llama al cerrar: con Esc, clic fuera o tu propio botón */
  onClose: () => void;
  /** Qué hace Esc. Si no lo pasas, cierra (si dismissible lo permite) */
  onEscape?: () => void;
  /** Si lo pasas, sale el botón "guardar" */
  saveAction?: () => void;
  /**
   * false = no se puede cerrar: ni Esc, ni clic fuera, ni botón "cerrar".
   * Para dialogs obligatorios (ej. elegir proyecto al entrar a dibujar).
   */
  dismissible?: boolean;
  /** Título opcional (se pinta como <h2>). Arrastrándolo se mueve el dialog */
  title?: string;
  /** Lo que va dentro: texto, formularios, botones... */
  children: ReactNode;
  /**
   * Clases de Tailwind de la caja (fondo, tamaño, borde...).
   * Si la pasas, reemplaza a la de por defecto.
   * Ojo: deja "m-auto" si quieres que siga centrado.
   */
  className?: string;
  /** Sin caja, título ni botones: solo children (ej. a pantalla completa) */
  bare?: boolean;
  /** Cerrar al hacer clic fuera de la caja (por defecto sí) */
  closeOnBackdrop?: boolean;
};

// Dialog genérico usando el <dialog> nativo del navegador.
// Con showModal() el navegador ya hace por nosotros:
//   - ponerlo encima de todo (no hace falta z-index)
//   - el fondo oscuro (::backdrop → clase "backdrop:")
//   - cerrar con Esc
//   - no dejar pulsar lo de detrás mientras está abierto
export default function Dialog({
  open,
  onClose,
  onEscape,
  saveAction,
  title,
  children,
  className = "m-auto bg-transparent text-fg backdrop:bg-abyss/10",
  closeOnBackdrop = true,
  dismissible = true,
  bare = false,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Sincroniza la prop "open" con el <dialog> real.
  // (No se usa el atributo open={...} porque así no sale como modal)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      resetPanel(dialog); // siempre se abre en su sitio
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEscape(onEscape, { inDialog: true, enabled: open });

  return (
    <dialog
      ref={dialogRef}
      // El evento "close" salta al pulsar Esc: avisamos al padre
      onClose={(e) => {
        // Si no se puede cerrar pero el navegador lo cerró igual
        // (Chrome deja cerrar con Esc a la 2ª vez), lo volvemos a abrir
        if (!dismissible && open) e.currentTarget.showModal();
        else onClose();
      }}
      // "cancel" = el usuario pulsó Esc. preventDefault lo bloquea
      onCancel={(e) => {
        if (!dismissible) e.preventDefault();
      }}
      // Clic fuera: el fondo (::backdrop) cuenta como el propio <dialog>.
      // Por eso el padding va en el <div> de dentro: así un clic
      // dentro de la caja nunca tiene como target al <dialog>.
      onClick={(e) => {
        if (dismissible && closeOnBackdrop && e.target === e.currentTarget)
          onClose();
      }}
      className={className}
    >
      {bare ? children : <div className="p-6 dialog-box flex flex-col gap-4">
        {title && (
          <h2
            title="Arrastra para mover · doble clic: a su sitio"
            onPointerDown={(e) => dragPanel(e, "dialog")}
            onDoubleClick={() => resetPanel(dialogRef.current)}
            // -m/p: se coge por toda la franja de arriba, no solo por las letras
            className={`-m-6 mb-0 p-6 pb-3 font-silk ${dragHandleClass}`}
          >
            {title}
          </h2>
        )}
        {children}
        {/* Botones de abajo: solo si hay alguno que mostrar */}
        {(saveAction || dismissible) && (
          <div className="w-full flex justify-around">
            {dismissible && (
              <button
                type="button"
                // self-center (no justify-self-center): dentro de un flex es "self-*"
                className="dialog-box px-5 py-2.5 self-center clic-btn"
                // El botón cierra siempre (closeOnBackdrop es solo para el clic fuera)
                onClick={onClose}
              >
                cerrar
              </button>
            )}
            {saveAction && (
              <button
                type="button"
                // self-center (no justify-self-center): dentro de un flex es "self-*"
                className="dialog-box px-5 py-2.5 self-center clic-btn"
                onClick={saveAction}
              >
                guardar
              </button>
            )}
          </div>
        )}
      </div>}
    </dialog>
  );
}
