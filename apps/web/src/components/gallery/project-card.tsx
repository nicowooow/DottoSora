// Un dibujo en la galería: miniatura, nombre y su menú (⋯).
import EditableText from "@components/inputs/editable-text";
import "@styles/select.css";
import ProjectPreview from "@components/ui/project-preview";
import { MenuItem, PopoverMenu, closePopover } from "@components/ui/popover-menu";
import { sizeLabel } from "@/project/presets";
import type { Project } from "@/project/types";
import { relativeTime } from "@/utils/relative-time";
import { useState } from "react";
import { dragProject } from "./use-drop-project";

export type FolderOption = { id: string; label: string };

export default function ProjectCard({
  project,
  folderId,
  folders,
  time,
  onOpen,
  onRename,
  onMove,
  onDuplicate,
  onTrash,
}: {
  project: Project;
  folderId: string | null;
  /** Carpetas a las que se puede mover */
  folders: FolderOption[];
  /** Momento que se enseña: modificado, abierto... */
  time: number;
  onOpen: () => void;
  onRename: (name: string) => void;
  onMove: (folderId: string | null) => void;
  onDuplicate: () => void;
  onTrash: () => void;
}) {
  const [renaming, setRenaming] = useState(false);

  return (
    <li className="flex flex-col gap-1.5 min-w-0" {...(!renaming && dragProject(project.id))}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Abrir ${project.name}`}
        className="cursor-pointer outline-none hover:brightness-125 focus-visible:outline-2 focus-visible:outline-glow"
      >
        <ProjectPreview project={project} large className="w-full aspect-[10/7]" />
      </button>
      <div className="flex items-start gap-1 px-1">
        <div className="flex-1 min-w-0">
          {renaming ? (
            <EditableText
              label="Nombre del dibujo"
              value={project.name}
              autoFocus
              className="w-full text-ice"
              onCommit={onRename}
              onDone={() => setRenaming(false)}
            />
          ) : (
            <span title={project.name} className="block text-ice truncate">
              {project.name}
            </span>
          )}
          <span className="block text-xs text-muted truncate">
            {[sizeLabel(project), relativeTime(time)].filter(Boolean).join(" · ")}
          </span>
        </div>
        <PopoverMenu
          label={`Opciones de ${project.name}`}
          button="⋯"
          className="px-2 text-lg leading-none text-muted hover:text-fg"
        >
          <MenuItem onClick={() => setRenaming(true)}>Cambiar nombre</MenuItem>
          <MenuItem onClick={onDuplicate}>Duplicar</MenuItem>
          {folders.length > 0 && (
            <label className="flex flex-col gap-1 px-3 py-1.5 text-sm">
              Mover a
              <select
                value={folderId ?? ""}
                onChange={(e) => {
                  closePopover(e.currentTarget);
                  onMove(e.target.value || null);
                }}
                className="px-select max-w-56"
              >
                <option value="">Sin carpeta</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <MenuItem onClick={onTrash}>Mover a la papelera</MenuItem>
        </PopoverMenu>
      </div>
    </li>
  );
}

/** En la papelera no se abre: primero se restaura */
export function DeletedCard({
  project,
  onRestore,
  onDelete,
}: {
  project: Project;
  onRestore: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex flex-col gap-1.5 min-w-0">
      <div className="opacity-60">
        <ProjectPreview project={project} large className="w-full aspect-[10/7]" />
      </div>
      <div className="flex items-start gap-1 px-1">
        <div className="flex-1 min-w-0">
          <span title={project.name} className="block truncate">{project.name}</span>
          <span className="block text-xs text-muted truncate">
            Borrado {relativeTime(project.deletedAt ?? 0)}
          </span>
        </div>
        <PopoverMenu
          label={`Opciones de ${project.name}`}
          button="⋯"
          className="px-2 text-lg leading-none text-muted hover:text-fg"
        >
          <MenuItem onClick={onRestore}>Restaurar</MenuItem>
          <MenuItem confirm="¿Seguro? No se puede deshacer" onClick={onDelete}>
            Eliminar para siempre
          </MenuItem>
        </PopoverMenu>
      </div>
    </li>
  );
}
