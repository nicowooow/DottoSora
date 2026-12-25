// Lo común a las 3 páginas de dibujo. Cada una solo dice su modo y herramientas.
import { useState } from "react";
import Layout from "@layouts/layout";
import { useProject } from "@/context/project-context";
import type { ToolId } from "@/drawing/tool-items";
import type { Mode } from "@/project/types";
import ProjectGallery from "@components/gallery/project-gallery";
import DrawingWorkspace from "./drawing-workspace";

export default function DrawingPage({
  mode,
  toolIds,
}: {
  mode: Mode;
  toolIds: ToolId[];
}) {
  const { project, session } = useProject();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <Layout>
      {project?.mode === mode && (
        // key: al abrir otro dibujo se empieza de cero (historial, zoom...)
        <DrawingWorkspace
          key={session}
          project={project}
          toolIds={toolIds}
          onOpenMenu={() => setMenuOpen(true)}
        />
      )}
      <ProjectGallery
        mode={mode}
        menuOpen={menuOpen}
        onMenuClose={() => setMenuOpen(false)}
      />
    </Layout>
  );
}
