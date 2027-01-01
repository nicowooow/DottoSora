// Una carpeta: en la lista de la izquierda (row) o entre los dibujos (tarjeta).
import type { ReactNode } from "react";
import ProjectPreview from "@components/ui/project-preview";
import UseSvg from "@components/ui/use-svg";
import type { Project } from "@/project/types";
import { useDropProject } from "./use-drop-project";

export default function FolderButton({
  name,
  detail,
  cover,
  icon = "folder-open",
  pathSpray = "/svg/files.svg",
  row = false,
  active = false,
  busy,
  onOpen,
  onDropProject,
}: {
  name: string;
  detail?: ReactNode;
  /** Dibujo que hace de portada; sin él se ve el icono */
  cover?: Project;
  icon?: string;
  pathSpray?: string;
  row?: boolean;
  active?: boolean;
  /** Trabajando: ver useBusy */
  busy?: boolean;
  onOpen: () => void;
  /** Sin él no se puede soltar nada encima */
  onDropProject?: (projectId: string) => void;
}) {
  const { over, dropProps } = useDropProject((id) => onDropProject?.(id));
  const size = row ? "w-12 h-10" : "w-full aspect-[10/7]";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-busy={busy}
      aria-current={active || undefined}
      {...(onDropProject && dropProps)}
      className={`flex min-w-0 cursor-pointer text-left outline-none focus-visible:outline-2 focus-visible:outline-glow ${
        row
          ? "items-center gap-3 p-1 pr-3 shrink-0 md:w-full"
          : "flex-col gap-1.5 w-full"
      } ${over ? "bg-ocean" : active ? "bg-deep" : "hover:bg-navy"}`}
    >
      {cover ? (
        <ProjectPreview project={cover} large={!row} className={size} />
      ) : (
        <span
          className={`${size} shrink-0 flex items-center justify-center bg-night border-2 border-deep text-muted`}
        >
          <UseSvg
            icon={icon}
            titleSvg=""
            pathSpray={pathSpray}
            className={row ? "size-5" : "size-10"}
          />
        </span>
      )}
      <span className={`min-w-0 ${row ? "" : "w-full px-1 pb-1"}`}>
        <span className={`flex items-center gap-1.5 ${active ? "text-ice" : ""}`}>
          {/* Con portada, lo que la distingue de un dibujo */}
          {!row && <UseSvg icon={icon} titleSvg="" pathSpray={pathSpray} className="size-4" />}
          <span className="truncate">{name}</span>
        </span>
        {detail && <span className="block text-xs text-muted truncate">{detail}</span>}
      </span>
    </button>
  );
}
