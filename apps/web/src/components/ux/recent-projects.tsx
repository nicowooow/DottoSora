// "Continuar": los últimos dibujos guardados, a un clic.
// Lo usan el inicio (todos los modos) y el StartDialog (solo el suyo).
import "@styles/dialog.css";
import { useEffect, useState } from "react";
import { useProject } from "@/context/project-context";
import type { Mode, Project } from "@/project/types";
import { listProjects } from "@/storage/projects-db";
import ProjectSummary from "@components/ui/project-summary";

const LIMIT = 3;

export default function RecentProjects({
  mode,
  onOpen,
  listClassName = "flex flex-col gap-2",
}: {
  /** Sin mode salen los de todos los modos */
  mode?: Mode;
  onOpen: (project: Project) => void;
  listClassName?: string;
}) {
  const { project: opened } = useProject();
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    listProjects(mode)
      .then((list) => setProjects(list.slice(0, LIMIT)))
      // Es solo un atajo: si falla no se muestra (el error sale en "Abrir guardado")
      .catch(() => setProjects([]));
  }, [mode]);

  if (projects.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 w-full">
      <h3 className="font-silk text-xs text-muted">Continuar</h3>
      <ul className={listClassName}>
        {projects.map((p) => (
          <li key={p.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onOpen(p)}
              className="dialog-box [--px-corner:3px] [--px-border:2px] w-full p-2 text-left cursor-pointer hover:[--dialog-bg:var(--color-navy)] outline-none focus-visible:[--dialog-border:var(--color-glow)]"
            >
              {/* El que está abierto se retoma tal cual: se enseña con lo no guardado */}
              <ProjectSummary project={p.id === opened?.id ? opened : p} showMode={!mode} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
