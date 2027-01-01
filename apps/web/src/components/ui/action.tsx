// Botón pequeño de los paneles laterales (Girar, Alinear...) y su fila.
import type { ReactNode } from "react";

export const ActionRow = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap gap-2">{children}</div>
);

export function Action({
  children,
  title,
  active = false,
  disabled,
  busy,
  onClick,
}: {
  children: ReactNode;
  /** Su atajo, al dejar el ratón encima */
  title?: string;
  active?: boolean;
  disabled?: boolean;
  /** Trabajando: ver useBusy */
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      aria-busy={busy}
      onClick={onClick}
      className={`dialog-box [--px-corner:3px] [--px-border:2px] clic-btn px-2.5 py-1.5 text-xs cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${active ? "text-ice [--dialog-bg:var(--color-deep)]" : ""}`}
    >
      {children}
    </button>
  );
}
