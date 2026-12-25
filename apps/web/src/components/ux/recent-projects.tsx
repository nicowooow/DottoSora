// "Continuar": los últimos dibujos guardados, a un clic.
// Sale en el inicio, con los de todos los modos.
import "@styles/dialog.css";
import { useEffect, useState } from "react";
import { useProject } from "@/context/project-context";
import type { Project } from "@/project/types";
import { listProjects } from "@/storage/projects-db";
import ProjectSummary from "@components/ui/project-summary";

const LIMIT = 3;

export default function RecentProjects({
  onOpen,
  listClassName,
}: {
  onOpen: (project: Project) => void;
  listClassName: string;
}) {
  const { project: opened } = useProject();
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    listProjects()
      .then((list) => setProjects(list.slice(0, LIMIT)))
      // Es solo un atajo: si falla no se muestra (el error sale en la galería)
      .catch(() => setProjects([]));
  }, []);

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
              <ProjectSummary project={p.id === opened?.id ? opened : p} showMode />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
