// Miniatura + nombre + datos de un dibujo guardado: "32 × 32 · hace 2 horas"
import { MODE_LABELS, sizeLabel } from "@/project/presets";
import type { Project } from "@/project/types";
import { relativeTime } from "@/utils/relative-time";
import ProjectPreview from "./project-preview";

export default function ProjectSummary({
  project,
  showMode = false,
}: {
  project: Project;
  /** true donde se mezclan modos (el inicio) */
  showMode?: boolean;
}) {
  const details = [
    showMode && MODE_LABELS[project.mode],
    sizeLabel(project),
    relativeTime(project.updatedAt),
  ].filter(Boolean);

  return (
    <span className="flex items-center gap-3">
      <ProjectPreview project={project} />
      <span className="min-w-0">
        <span className="block text-ice truncate">{project.name}</span>
        <span className="block text-xs text-muted truncate">
          {details.join(" · ")}
        </span>
      </span>
    </span>
  );
}
