// Menú lateral derecho, al lado de las capas si están abiertas. No es un <dialog>: se puede seguir dibujando con él abierto.
import type { ReactNode } from "react";

export default function SidePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    // Entre la barra de arriba y la de herramientas. El hueco de debajo del
    // panel deja pasar el puntero al lienzo
    <aside
      aria-label={title}
      className="fixed right-[calc(0.5rem+var(--layers))] top-[calc(4rem+var(--ruler))] bottom-18 z-10 w-[min(20rem,calc(100vw-1rem))] pointer-events-none"
    >
      <div className="dialog-box flex flex-col gap-3 p-4 max-h-full pointer-events-auto text-fg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-silk text-sm">{title}</h2>
          <button
            type="button"
            title="Cerrar (S o Esc)"
            aria-label="Cerrar"
            onClick={onClose}
            className="cursor-pointer px-2 text-muted hover:text-fg"
          >
            ✕
          </button>
        </div>
        <div className="flex flex-col gap-3 overflow-y-auto -m-1 p-1 pr-3">{children}</div>
      </div>
    </aside>
  );
}
