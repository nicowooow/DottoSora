import UseSvg from "./use-svg";

const button =
  "dialog-box [--px-corner:3px] [--px-border:2px] parent-clic-btn flex items-center gap-2 px-3.5 py-2 text-sm cursor-pointer";

/** Botón con icono de /svg/files.svg */
export function IconButton({
  icon,
  children,
  pathSpray = "/svg/files.svg",
  onClick,
}: {
  icon: string;
  children: string;
  pathSpray?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={button} onClick={onClick}>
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
