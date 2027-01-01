import type { MouseEvent } from "react";
import UseSvg from "./use-svg";

const button =
  "dialog-box [--px-corner:3px] [--px-border:2px] parent-clic-btn flex items-center gap-2 px-3.5 py-2 text-sm cursor-pointer";

/** Botón con icono de /svg/files.svg */
export function IconButton({
  icon,
  children,
  pathSpray = "/svg/files.svg",
  busy,
  onClick,
}: {
  icon: string;
  children: string;
  pathSpray?: string;
  /** Trabajando: ver useBusy */
  busy?: boolean;
  onClick: (e: MouseEvent) => void;
}) {
  return (
    <button type="button" aria-busy={busy} className={button} onClick={onClick}>
      <UseSvg
        icon={icon}
        titleSvg={children}
        pathSpray={pathSpray}
        className="size-5 clic-btn"
      />
      {children}
    </button>
  );
}
