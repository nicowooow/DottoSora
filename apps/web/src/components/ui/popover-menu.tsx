// Botón que abre un menú pequeño. Usa el "popover" nativo: queda por encima de
// todo y se cierra solo al pulsar fuera o con Esc.
import { useId, useRef, useState, type MouseEvent, type ReactNode } from "react";

export function PopoverMenu({
  label,
  button,
  className = "",
  children,
}: {
  /** Para lectores de pantalla y al dejar el ratón encima */
  label: string;
  /** Lo que se ve en el botón */
  button: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const menuRef = useRef<HTMLDivElement>(null);

  // Junto al botón, hacia el lado de la pantalla donde hay sitio
  const place = (e: MouseEvent<HTMLButtonElement>) => {
    const menu = menuRef.current;
    if (!menu) return;
    const { top, bottom, left, right } = e.currentTarget.getBoundingClientRect();
    const up = bottom > window.innerHeight * 0.6;
    const toRight = left < window.innerWidth / 2;
    Object.assign(menu.style, {
      top: up ? "auto" : `${bottom + 4}px`,
      bottom: up ? `${window.innerHeight - top + 4}px` : "auto",
      left: toRight ? `${left}px` : "auto",
      right: toRight ? "auto" : `${window.innerWidth - right}px`,
    });
  };

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        title={label}
        aria-label={label}
        onClick={place}
        className={`cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-glow ${className}`}
      >
        {button}
      </button>
      <div
        ref={menuRef}
        id={id}
        popover="auto"
        className="fixed m-0 p-0 bg-transparent text-fg overflow-visible"
      >
        <div className="dialog-box [--px-corner:3px] [--px-border:2px] flex flex-col gap-1 p-2 min-w-48">
          {children}
        </div>
      </div>
    </>
  );
}

/** Cierra el menú que contiene a este elemento */
export const closePopover = (el: Element) =>
  el.closest<HTMLElement>("[popover]")?.hidePopover();

export function MenuItem({
  children,
  confirm,
  onClick,
}: {
  children: string;
  /** Si se pasa, pide un 2º clic con este texto */
  confirm?: string;
  onClick: () => void;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        if (confirm && !armed) return setArmed(true);
        // Un doble clic no es confirmar
        if (confirm && e.detail > 1) return;
        setArmed(false);
        closePopover(e.currentTarget);
        onClick();
      }}
      // Si cambias de idea, se desarma
      onBlur={() => setArmed(false)}
      onMouseLeave={() => setArmed(false)}
      className={`px-3 py-1.5 text-left text-sm cursor-pointer outline-none hover:bg-navy focus-visible:bg-navy ${confirm ? "text-error" : ""}`}
    >
      {armed ? confirm : children}
    </button>
  );
}
