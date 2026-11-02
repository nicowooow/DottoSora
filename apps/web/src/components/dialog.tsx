import { useEffect, useRef, type ReactNode } from "react";
import "@styles/dialog.css";
type DialogProps = {
  /** Si está abierto o no. Lo controla el padre con un useState */
  open: boolean;
  /** Se llama al cerrar: con Esc, clic fuera o tu propio botón */
  onClose: () => void;
  /** Título opcional (se pinta como <h2>) */
  title?: string;
  /** Lo que va dentro: texto, formularios, botones... */
  children: ReactNode;
  /**
   * Clases de Tailwind de la caja (fondo, tamaño, borde...).
   * Si la pasas, reemplaza a la de por defecto.
   * Ojo: deja "m-auto" si quieres que siga centrado.
   */
  className?: string;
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
  title,
  children,
  className = "m-auto bg-transparent text-fg backdrop:bg-abyss/10",
  closeOnBackdrop = true,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Sincroniza la prop "open" con el <dialog> real.
  // (No se usa el atributo open={...} porque así no sale como modal)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      // El evento "close" salta al pulsar Esc: avisamos al padre
      onClose={onClose}
      // Clic fuera: el fondo (::backdrop) cuenta como el propio <dialog>.
      // Por eso el padding va en el <div> de dentro: así un clic
      // dentro de la caja nunca tiene como target al <dialog>.
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
      className={className}
    >
      <div className="p-4 dialog-box flex flex-col gap-2">
        {title && <h2 className="mb-3 font-silk">{title}</h2>}
        {children}
        <button
          type="button"
          // self-center (no justify-self-center): dentro de un flex es "self-*"
          className="dialog-box p-2 self-center"
          // El botón cierra siempre (closeOnBackdrop es solo para el clic fuera)
          onClick={onClose}
        >
          cerrar
        </button>
      </div>
    </dialog>
  );
}
