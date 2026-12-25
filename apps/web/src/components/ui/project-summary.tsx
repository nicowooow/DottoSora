// Nombre + datos de un dibujo guardado: "32 × 32 · hace 2 horas"
import { MODE_LABELS, sizeLabel } from "@/project/presets";
import type { Project } from "@/project/types";
import { relativeTime } from "@/utils/relative-time";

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
    <>
      <span className="block text-ice truncate">{project.name}</span>
      <span className="block text-xs text-muted truncate">
        {details.join(" · ")}
      </span>
    </>
  );
}
